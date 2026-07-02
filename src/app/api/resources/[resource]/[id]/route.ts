import { db } from "@/db";
import { eq } from "drizzle-orm";
import { json, error, withUser } from "@/lib/api";
import { resourceRegistry, parseResourceBody } from "@/lib/resources";

export const dynamic = "force-dynamic";

export const PATCH = withUser(async ({ params, req }) => {
  const cfg = resourceRegistry[params.resource];
  if (!cfg) return error("Unknown resource", 404);
  const id = params.id;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return error("Invalid request body", 400);
  }

  const { data, errors } = parseResourceBody(cfg, body);
  if (Object.keys(errors).length) {
    return error("Validation failed", 422);
  }

  try {
    const [updated] = (await db
      .update(cfg.table)
      .set(data)
      .where(eq(cfg.table.id, id))
      .returning()) as any[];
    if (!updated) return error("Record not found", 404);
    return json({ data: updated });
  } catch (e) {
    console.error("[resource update]", e);
    const msg = (e as Error)?.message ?? "";
    if (msg.includes("unique") || msg.includes("duplicate")) {
      return error("A record with that value already exists", 409);
    }
    return error("Failed to update record", 500);
  }
});

export const DELETE = withUser(async ({ params }) => {
  const cfg = resourceRegistry[params.resource];
  if (!cfg) return error("Unknown resource", 404);
  const id = params.id;

  if (cfg.refs && cfg.refs.length) {
    for (const ref of cfg.refs) {
      const usage = await ref.count(id);
      if (usage > 0) {
        return error(
          `Cannot delete: this ${cfg.singularLabel.toLowerCase()} is referenced by ${usage} ${ref.label}.`,
          409,
        );
      }
    }
  }

  try {
    const [deleted] = (await db
      .delete(cfg.table)
      .where(eq(cfg.table.id, id))
      .returning()) as any[];
    if (!deleted) return error("Record not found", 404);
    return json({ ok: true });
  } catch (e) {
    console.error("[resource delete]", e);
    return error("Failed to delete record", 500);
  }
});
