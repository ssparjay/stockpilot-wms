import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { json, error, withAdmin } from "@/lib/api";
import { hashPassword } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const PATCH = withAdmin(async ({ params, req }) => {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return error("Invalid request body", 400);
  }
  const data: Record<string, unknown> = {};
  if (body.name !== undefined) {
    const v = String(body.name).trim();
    if (!v) return error("Name is required", 422);
    data.name = v;
  }
  if (body.role !== undefined)
    data.role = body.role === "admin" ? "admin" : "staff";
  if (body.active !== undefined) data.active = body.active ? 1 : 0;
  if (body.password !== undefined && String(body.password).length > 0) {
    const pw = String(body.password);
    if (pw.length < 6) return error("Password must be at least 6 characters", 422);
    data.passwordHash = await hashPassword(pw);
  }

  const [updated] = await db
    .update(users)
    .set(data as Partial<typeof users.$inferInsert>)
    .where(eq(users.id, params.id))
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      avatarColor: users.avatarColor,
      active: users.active,
      createdAt: users.createdAt,
    });
  if (!updated) return error("User not found", 404);
  return json({ data: updated });
});

export const DELETE = withAdmin(async ({ params }) => {
  if (params.id) {
    const [self] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, "admin@wms.dev"))
      .limit(1);
    if (self?.id === params.id)
      return error("The primary admin account cannot be deleted", 409);
  }
  const [deleted] = await db
    .delete(users)
    .where(eq(users.id, params.id))
    .returning();
  if (!deleted) return error("User not found", 404);
  return json({ ok: true });
});
