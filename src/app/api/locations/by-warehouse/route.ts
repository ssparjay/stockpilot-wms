import { db } from "@/db";
import { locations } from "@/db/schema";
import { eq } from "drizzle-orm";
import { json, error, withUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = withUser(async ({ req }) => {
  const url = new URL(req.url);
  const warehouseId = url.searchParams.get("warehouseId");
  if (!warehouseId || warehouseId === "none") return json({ data: [] });
  const rows = await db
    .select({ id: locations.id, code: locations.code, warehouseId: locations.warehouseId })
    .from(locations)
    .where(eq(locations.warehouseId, warehouseId));
  return json({ data: rows });
});
