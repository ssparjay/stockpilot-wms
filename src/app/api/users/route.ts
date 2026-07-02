import { db } from "@/db";
import { users } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { json, error, withAdmin } from "@/lib/api";
import { hashPassword } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const GET = withAdmin(async () => {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      avatarColor: users.avatarColor,
      active: users.active,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt));
  return json({ data: rows });
});

export const POST = withAdmin(async ({ req }) => {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return error("Invalid request body", 400);
  }

  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const role = body.role === "admin" ? "admin" : "staff";
  const password = String(body.password ?? "");
  const errors: Record<string, string> = {};
  if (!name) errors.name = "Name is required";
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    errors.email = "Valid email is required";
  if (password.length < 6) errors.password = "Password must be at least 6 characters";
  if (Object.keys(errors).length)
    return json({ error: "Validation failed", fields: errors }, 422);

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existing) return error("A user with that email already exists", 409);

  const colors = ["indigo", "emerald", "rose", "amber", "violet", "cyan", "blue"];
  const passwordHash = await hashPassword(password);
  const [created] = await db
    .insert(users)
    .values({
      name,
      email,
      role,
      passwordHash,
      avatarColor: colors[Math.floor(Math.random() * colors.length)],
    })
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      avatarColor: users.avatarColor,
      active: users.active,
      createdAt: users.createdAt,
    });

  return json({ data: created }, 201);
});
