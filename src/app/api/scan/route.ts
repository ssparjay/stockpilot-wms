import { db } from "@/db";
import {
  products,
  categories,
  inventory,
  warehouses,
  locations,
} from "@/db/schema";
import { eq, or, ilike, and } from "drizzle-orm";
import { json, error, withUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = withUser(async ({ req }) => {
  const url = new URL(req.url);
  const code = (url.searchParams.get("code") || "").trim();
  if (!code) return error("Scan code is required", 400);

  const [product] = await db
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
      categoryId: products.categoryId,
      categoryName: categories.name,
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(
      or(
        eq(products.sku, code),
        eq(products.barcode, code),
        ilike(products.barcode, code),
      ),
    )
    .limit(1);

  if (!product) return json({ found: false, code });

  const buckets = await db
    .select({
      warehouseId: warehouses.id,
      warehouseName: warehouses.name,
      locationId: locations.id,
      locationCode: locations.code,
      quantity: inventory.quantity,
    })
    .from(inventory)
    .innerJoin(warehouses, eq(inventory.warehouseId, warehouses.id))
    .leftJoin(locations, eq(inventory.locationId, locations.id))
    .where(
      and(
        eq(inventory.productId, product.id),
        eq(inventory.warehouseId, warehouses.id),
      ),
    );

  const onHand = buckets.reduce((s, b) => s + Number(b.quantity ?? 0), 0);
  const byWarehouse = new Map<string, { name: string; qty: number }>();
  for (const b of buckets) {
    const cur = byWarehouse.get(b.warehouseId);
    if (cur) cur.qty += Number(b.quantity ?? 0);
    else
      byWarehouse.set(b.warehouseId, {
        name: b.warehouseName,
        qty: Number(b.quantity ?? 0),
      });
  }

  return json({
    found: true,
    product: {
      ...product,
      onHand,
      status:
        onHand <= 0
          ? ("out" as const)
          : onHand < product.minStock
            ? ("low" as const)
            : ("ok" as const),
    },
    stock: buckets.map((b) => ({
      ...b,
      quantity: Number(b.quantity ?? 0),
    })),
    byWarehouse: Array.from(byWarehouse.values()),
  });
});
