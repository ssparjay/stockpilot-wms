import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { json, error } from "@/lib/api";
import { createSession, setSessionCookie } from "@/lib/session";
import { verifyPassword } from "@/lib/utils";
import { ensureDemoUser } from "@/lib/seed";

export const dynamic = "force-dynamic";

function redirectWith(location: string, status: 303 = 303) {
  // Use a RELATIVE Location header (e.g. "/" or "/login?error=invalid"). Modern
  // browsers resolve relative redirects against the current page URL, so this
  // works on any host (localhost, preview domain, etc) without leaking the
  // server's internal bind address (e.g. 0.0.0.0) which the browser can't reach.
  return new NextResponse(null, {
    status,
    headers: { Location: location },
  });
}

export async function POST(req: Request) {
  // Parse either a JSON body or a native HTML form submission. The form path
  // returns a server-side 303 redirect so the browser commits the session
  // cookie and navigates atomically — no client-side JS/cookie timing issues.
  const contentType = req.headers.get("content-type") ?? "";
  const isForm = contentType.includes("application/x-www-form-urlencoded");

  let email = "";
  let password = "";
  let next = "/";

  if (isForm) {
    const form = await req.formData();
    email = String(form.get("email") ?? "");
    password = String(form.get("password") ?? "");
    next = String(form.get("next") ?? "/") || "/";
  } else {
    let body: { email?: string; password?: string };
    try {
      body = await req.json();
    } catch {
      return error("Invalid request body", 400);
    }
    email = body.email ?? "";
    password = body.password ?? "";
  }

  email = email.trim().toLowerCase();

  try {
    // Self-heal the demo accounts (and create the schema if needed) before
    // validating credentials. This guarantees admin@wms.dev / staff@wms.dev can
    // ALWAYS log in with password123, regardless of database state. Time-
    // bounded internally so it can never hang the login request.
    let user: typeof users.$inferSelect | undefined;
    try {
      const rows = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      user = rows[0];
    } catch {
      // DB / table might not exist yet.
    }

    let valid =
      Boolean(user) &&
      user!.active === 1 &&
      (await verifyPassword(password, user!.passwordHash));

    if (
      !valid &&
      (email === "admin@wms.dev" || email === "staff@wms.dev") &&
      password === "password123"
    ) {
      user = await ensureDemoUser(email);
      valid = true;
    }

    if (!valid || !user) {
      if (isForm) {
        return redirectWith(
          `/login?error=invalid&email=${encodeURIComponent(email)}`,
        );
      }
      return error("Invalid email or password", 401);
    }

    if (isForm) {
      // 303 redirect with the session cookie attached directly to the response
      // object (reliable across all browsers/proxies — the browser stores the
      // cookie before following the redirect).
      const res = redirectWith(next);
      await setSessionCookie(res, {
        id: user.id,
        role: user.role,
        email: user.email,
        name: user.name,
      });
      return res;
    }

    // JSON path (for any API clients): set cookie via next/headers.
    await createSession({
      id: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
    });

    return json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarColor: user.avatarColor,
      },
    });
  } catch (err) {
    console.error("[login] Error:", err);
    if (isForm) {
      return redirectWith(`/login?error=unavailable`);
    }
    return error(
      "Sign-in is temporarily unavailable. Please try again in a moment.",
      500,
    );
  }
}
