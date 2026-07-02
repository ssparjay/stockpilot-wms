import { db } from "@/db";
import {
  products,
  inventory,
  stockMovements,
  categories,
  warehouses,
  locations,
  users,
} from "@/db/schema";
import {
  sql,
  eq,
  and,
  gte,
  desc,
  count,
  sum,
} from "drizzle-orm";
import { json, withUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = withUser(async () => {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setDate(now.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const [[productCount], [stockAgg], [warehouseCount], [locationCount]] =
    await Promise.all([
      db.select({ value: count() }).from(products),
      db
        .select({
          units: sum(inventory.quantity),
          value: sql<string>`sum(${inventory.quantity} * ${products.costPrice})`,
        })
        .from(inventory)
        .innerJoin(products, eq(inventory.productId, products.id)),
      db.select({ value: count() }).from(warehouses),
      db.select({ value: count() }).from(locations),
    ]);

  const totalUnits = Number(stockAgg?.units ?? 0);
  const totalValue = Number(stockAgg?.value ?? 0);

  // On-hand per product for low-stock detection
  const onHandRows = await db
    .select({
      id: products.id,
      sku: products.sku,
      name: products.name,
      minStock: products.minStock,
      onHand: sum(inventory.quantity),
    })
    .from(products)
    .leftJoin(inventory, eq(inventory.productId, products.id))
    .groupBy(products.id, products.sku, products.name, products.minStock);

  const lowStock = onHandRows
    .map((r) => ({
      id: r.id,
      sku: r.sku,
      name: r.name,
      minStock: r.minStock,
      onHand: Number(r.onHand ?? 0),
    }))
    .filter((r) => r.onHand < r.minStock)
    .sort((a, b) => a.onHand - b.onHand || a.minStock - b.minStock)
    .slice(0, 6);

  const lowStockCount = onHandRows.filter(
    (r) => Number(r.onHand ?? 0) < r.minStock,
  ).length;

  const [[todayInbound], [todayOutbound]] = await Promise.all([
    db
      .select({ value: sum(stockMovements.quantity) })
      .from(stockMovements)
      .where(
        and(
          eq(stockMovements.type, "inbound"),
          gte(stockMovements.createdAt, startOfToday),
        ),
      ),
    db
      .select({ value: sum(stockMovements.quantity) })
      .from(stockMovements)
      .where(
        and(
          eq(stockMovements.type, "outbound"),
          gte(stockMovements.createdAt, startOfToday),
        ),
      ),
  ]);

  // Movements over last 7 days grouped by day + type
  const seriesRows = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${stockMovements.createdAt}), 'YYYY-MM-DD')`.as(
        "day",
      ),
      type: stockMovements.type,
      qty: sum(stockMovements.quantity),
    })
    .from(stockMovements)
    .where(gte(stockMovements.createdAt, sevenDaysAgo))
    .groupBy(sql`day`, stockMovements.type);

  const seriesMap = new Map<string, { inbound: number; outbound: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    d.setHours(0, 0, 0, 0);
    seriesMap.set(d.toISOString().slice(0, 10), { inbound: 0, outbound: 0 });
  }
  for (const row of seriesRows) {
    const entry = seriesMap.get(row.day);
    if (!entry) continue;
    if (row.type === "inbound") entry.inbound += Number(row.qty ?? 0);
    if (row.type === "outbound") entry.outbound += Number(row.qty ?? 0);
  }
  const series = Array.from(seriesMap.entries()).map(([day, val]) => ({
    day,
    label: new Date(day + "T00:00:00").toLocaleDateString("en-US", {
      weekday: "short",
    }),
    inbound: val.inbound,
    outbound: val.outbound,
  }));

  // Stock value by category
  const valueExpr = sql<string>`coalesce(sum(${inventory.quantity} * ${products.costPrice}), 0)`;
  const categoryRows = await db
    .select({
      name: categories.name,
      color: categories.color,
      value: valueExpr,
    })
    .from(categories)
    .leftJoin(products, eq(products.categoryId, categories.id))
    .leftJoin(inventory, eq(inventory.productId, products.id))
    .groupBy(categories.id, categories.name, categories.color)
    .orderBy(desc(valueExpr));

  const byCategory = categoryRows
    .map((r) => ({
      name: r.name,
      color: r.color,
      value: Number(r.value ?? 0),
    }))
    .filter((r) => r.value > 0);

  // Recent movements
  const recent = await db
    .select({
      id: stockMovements.id,
      type: stockMovements.type,
      quantity: stockMovements.quantity,
      reference: stockMovements.reference,
      createdAt: stockMovements.createdAt,
      productSku: products.sku,
      productName: products.name,
      warehouseName: warehouses.name,
      locationCode: locations.code,
      userName: users.name,
    })
    .from(stockMovements)
    .innerJoin(products, eq(stockMovements.productId, products.id))
    .innerJoin(warehouses, eq(stockMovements.warehouseId, warehouses.id))
    .leftJoin(locations, eq(stockMovements.locationId, locations.id))
    .leftJoin(users, eq(stockMovements.userId, users.id))
    .orderBy(desc(stockMovements.createdAt))
    .limit(8);

  return json({
    stats: {
      products: Number(productCount?.value ?? 0),
      totalUnits,
      totalValue: String(totalValue),
      lowStockCount,
      warehouses: Number(warehouseCount?.value ?? 0),
      locations: Number(locationCount?.value ?? 0),
      todayInbound: Number(todayInbound?.value ?? 0),
      todayOutbound: Number(todayOutbound?.value ?? 0),
    },
    series,
    byCategory,
    lowStock,
    recent,
  });
});
