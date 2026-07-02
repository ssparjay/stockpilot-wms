import { db } from "@/db";
import { count, asc, desc } from "drizzle-orm";
import { json, error, withUser } from "@/lib/api";
import {
  resourceRegistry,
  parseResourceBody,
  buildSearchWhere,
} from "@/lib/resources";

export const dynamic = "force-dynamic";

export const GET = withUser(async ({ params, req }) => {
  const cfg = resourceRegistry[params.resource];
  if (!cfg) return error("Unknown resource", 404);

  const url = new URL(req.url);
  const search = url.searchParams.get("search")?.trim() || null;
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 500);
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);
  const minimal = url.searchParams.get("minimal") === "1";

  const where = await buildSearchWhere(cfg, search);

  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(cfg.table)
      .where(where ?? undefined)
      .orderBy(cfg.orderDir === "asc" ? cfg.orderColumn : cfg.orderColumn)
      .limit(limit)
      .offset(offset),
    db
      .select({ value: count() })
      .from(cfg.table)
      .where(where ?? undefined),
  ]);

  if (minimal) {
    return json({
      data: rows.map((r: any) => ({
        id: r.id,
        label:
          r[cfg.fields[0]?.key] ??
          r.name ??
          r.code ??
          r.id,
      })),
      total: Number(totalRows[0]?.value ?? 0),
    });
  }

  return json({
    data: rows,
    total: Number(totalRows[0]?.value ?? 0),
  });
});

export const POST = withUser(async ({ params, req }) => {
  const cfg = resourceRegistry[params.resource];
  if (!cfg) return error("Unknown resource", 404);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return error("Invalid request body", 400);
  }

  const { data, errors } = parseResourceBody(cfg, body);
  if (Object.keys(errors).length) {
    return error("Validation failed", 422, );
  }

  try {
    const [created] = (await db
      .insert(cfg.table)
      .values(data)
      .returning()) as any[];
    return json({ data: created }, 201);
  } catch (e) {
    console.error("[resource create]", e);
    const msg = (e as Error)?.message ?? "";
    if (msg.includes("unique") || msg.includes("duplicate")) {
      return error("A record with that value already exists", 409);
    }
    return error("Failed to create record", 500);
  }
});
