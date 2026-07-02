import { db } from "@/db";
import {
  inventory,
  products,
  warehouses,
  locations,
  categories,
  stockMovements,
} from "@/db/schema";
import { eq, and, ilike, or, desc, sum, sql } from "drizzle-orm";
import { json, error, withUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = withUser(async ({ req }) => {
  const url = new URL(req.url);
  const search = url.searchParams.get("search")?.trim() || null;
  const warehouseId = url.searchParams.get("warehouseId") || null;
  const onlyLow = url.searchParams.get("low") === "1";
  const groupBy = url.searchParams.get("groupBy") || "bucket";
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 200), 1000);
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);

  if (groupBy === "product") {
    // Aggregate per product across all buckets
    const filters = [];
    if (search)
      filters.push(
        or(
          ilike(products.name, `%${search}%`),
          ilike(products.sku, `%${search}%`),
          ilike(products.barcode, `%${search}%`),
        ),
      );
    if (warehouseId) filters.push(eq(inventory.warehouseId, warehouseId));
    const where = filters.length ? and(...filters) : undefined;

    const rows = await db
      .select({
        id: products.id,
        sku: products.sku,
        barcode: products.barcode,
        name: products.name,
        unit: products.unit,
        costPrice: products.costPrice,
        salePrice: products.salePrice,
        minStock: products.minStock,
        maxStock: products.maxStock,
        categoryName: categories.name,
        categoryColor: categories.color,
        onHand: sum(inventory.quantity),
      })
      .from(products)
      .leftJoin(inventory, eq(inventory.productId, products.id))
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(where)
      .groupBy(
        products.id,
        products.sku,
        products.barcode,
        products.name,
        products.unit,
        products.costPrice,
        products.salePrice,
        products.minStock,
        products.maxStock,
        categories.name,
        categories.color,
      )
      .orderBy(desc(products.name))
      .limit(limit)
      .offset(offset);

    const mapped = rows.map((r) => {
      const onHand = Number(r.onHand ?? 0);
      return {
        ...r,
        onHand,
        status:
          onHand <= 0
            ? ("out" as const)
            : onHand < r.minStock
              ? ("low" as const)
              : r.maxStock > 0 && onHand > r.maxStock
                ? ("over" as const)
                : ("ok" as const),
        stockValue: Number(r.costPrice) * onHand,
      };
    });

    const filtered = onlyLow ? mapped.filter((m) => m.status === "low" || m.status === "out") : mapped;
    return json({ data: filtered, total: filtered.length });
  }

  // bucket-level detail (per product / warehouse / location)
  const filters = [];
  if (search)
    filters.push(
      or(
        ilike(products.name, `%${search}%`),
        ilike(products.sku, `%${search}%`),
        ilike(products.barcode, `%${search}%`),
      ),
    );
  if (warehouseId) filters.push(eq(inventory.warehouseId, warehouseId));
  const where = filters.length ? and(...filters) : undefined;

  const rows = await db
    .select({
      id: inventory.id,
      productId: products.id,
      sku: products.sku,
      barcode: products.barcode,
      name: products.name,
      unit: products.unit,
      costPrice: products.costPrice,
      minStock: products.minStock,
      maxStock: products.maxStock,
      warehouseId: warehouses.id,
      warehouseName: warehouses.name,
      locationId: locations.id,
      locationCode: locations.code,
      quantity: inventory.quantity,
      updatedAt: inventory.updatedAt,
    })
    .from(inventory)
    .innerJoin(products, eq(inventory.productId, products.id))
    .innerJoin(warehouses, eq(inventory.warehouseId, warehouses.id))
    .leftJoin(locations, eq(inventory.locationId, locations.id))
    .where(where)
    .orderBy(desc(inventory.updatedAt))
    .limit(limit)
    .offset(offset);

  const mapped = rows.map((r) => {
    const qty = Number(r.quantity);
    return {
      ...r,
      stockValue: Number(r.costPrice) * qty,
      status:
        qty <= 0
          ? ("out" as const)
          : qty < r.minStock
            ? ("low" as const)
            : r.maxStock > 0 && qty > r.maxStock
              ? ("over" as const)
              : ("ok" as const),
    };
  });

  const filtered = onlyLow
    ? mapped.filter((m) => m.status === "low" || m.status === "out")
    : mapped;
  return json({ data: filtered, total: filtered.length });
});

export const PATCH = withUser(async ({ req, user }) => {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return error("Invalid request body", 400);
  }
  // Adjust a bucket to an absolute quantity (stock take)
  const inventoryId = String(body.id ?? "");
  const newQty = Math.trunc(Number(body.quantity));
  const reason = String(body.reason ?? "Manual stock adjustment").trim();
  if (!inventoryId) return error("Inventory id required", 400);
  if (Number.isNaN(newQty) || newQty < 0)
    return error("Quantity must be a non-negative number", 422);

  try {
    const result = await db.transaction(async (tx) => {
      const [bucket] = await tx
        .select()
        .from(inventory)
        .where(eq(inventory.id, inventoryId))
        .limit(1);
      if (!bucket) throw new Error("Inventory record not found");
      const oldQty = Number(bucket.quantity);
      const diff = newQty - oldQty;
      await tx
        .update(inventory)
        .set({ quantity: newQty, updatedAt: new Date() })
        .where(eq(inventory.id, inventoryId));
      await tx.insert(stockMovements).values({
        productId: bucket.productId,
        warehouseId: bucket.warehouseId,
        locationId: bucket.locationId,
        type: "adjustment",
        quantity: Math.abs(diff),
        reference:
          "ADJ-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
        partnerId: null,
        partnerType: null,
        userId: user.id,
        notes: `${diff >= 0 ? "+" : ""}${diff} — ${reason}`,
      });
      return { ok: true, diff };
    });
    return json(result);
  } catch (e) {
    const msg = (e as Error)?.message ?? "Failed to adjust inventory";
    console.error("[inventory adjust]", e);
    if (msg.includes("not found")) return error(msg, 404);
    return error(msg, 500);
  }
});
