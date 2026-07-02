import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

const SECRET =
  process.env.SESSION_SECRET || "warehouse-wms-dev-secret-please-change";

export type SessionPayload = {
  userId: string;
  role: "admin" | "staff";
  email: string;
  name: string;
  iat: number;
};

const COOKIE_NAME = "wms_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function sign(payload: string): string {
  return crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
}

function toBase64Url(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function fromBase64Url(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

/**
 * Determine if the current request is genuinely HTTPS by inspecting the
 * forwarded-proto header set by reverse proxies (e2b preview, etc).
 *
 * We default to FALSE when we cannot confirm HTTPS, because:
 *  - A non-secure cookie works on BOTH http and https (so login always works).
 *  - A `Secure` cookie is SILENTLY REJECTED by browsers over an http hop —
 *    which is the #1 cause of "login works in curl but not in the browser".
 */
async function isHttpsRequest(): Promise<boolean> {
  try {
    const h = await headers();
    const xfp = h.get("x-forwarded-proto");
    if (xfp) return xfp.split(",")[0].trim().toLowerCase() === "https";
  } catch {
    /* headers() unavailable in this context */
  }
  return false;
}

/** Build the signed session token for a user. */
export function buildSessionToken(user: {
  id: string;
  role: "admin" | "staff";
  email: string;
  name: string;
}): string {
  const payload: SessionPayload = {
    userId: user.id,
    role: user.role,
    email: user.email,
    name: user.name,
    iat: Date.now(),
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  return `${encoded}.${sign(encoded)}`;
}

export async function createSession(user: {
  id: string;
  role: "admin" | "staff";
  email: string;
  name: string;
}) {
  const token = buildSessionToken(user);
  const store = await cookies();
  const secure = await isHttpsRequest();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

/**
 * Attach the session cookie directly to a NextResponse. Use this when the
 * response is a redirect (NextResponse.redirect) — cookies().set() from
 * next/headers does not reliably attach to a manually-returned response, so we
 * set it on the response object explicitly.
 */
export async function setSessionCookie(
  res: NextResponse,
  user: { id: string; role: "admin" | "staff"; email: string; name: string },
): Promise<NextResponse> {
  const token = buildSessionToken(user);
  const secure = await isHttpsRequest();
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  return res;
}

export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(COOKIE_NAME, "", { path: "/", maxAge: 0 });
  return res;
}

export async function destroySession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  if (sign(encoded) !== sig) return null;
  try {
    const payload = JSON.parse(fromBase64Url(encoded)) as SessionPayload;
    if (Date.now() - payload.iat > MAX_AGE * 1000) return null;
    return payload;
  } catch {
    return null;
  }
}

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "staff";
  avatarColor: string;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await getSession();
  if (!session) return null;
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      avatarColor: users.avatarColor,
    })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);
  if (!user) return null;
  return user;
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "admin") throw new Error("FORBIDDEN");
  return user;
}
