import { db } from "@/db";
import { products, categories, inventory } from "@/db/schema";
import { eq, ilike, or, and, desc, count, sum, sql } from "drizzle-orm";
import { json, error, withUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = withUser(async ({ req }) => {
  const url = new URL(req.url);
  const search = url.searchParams.get("search")?.trim() || null;
  const categoryId = url.searchParams.get("categoryId") || null;
  const onlyLow = url.searchParams.get("low") === "1";
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 500);
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);
  const minimal = url.searchParams.get("minimal") === "1";

  if (minimal) {
    const rows = await db
      .select({ id: products.id, name: products.name, sku: products.sku })
      .from(products)
      .orderBy(desc(products.name));
    return json({
      data: rows.map((r) => ({ id: r.id, label: `${r.sku} · ${r.name}` })),
    });
  }

  const filters = [];
  if (search) {
    filters.push(
      or(
        ilike(products.name, `%${search}%`),
        ilike(products.sku, `%${search}%`),
        ilike(products.barcode, `%${search}%`),
      ),
    );
  }
  if (categoryId) filters.push(eq(products.categoryId, categoryId));
  const where = filters.length ? and(...filters) : undefined;

  const havingClause = onlyLow
    ? sql`coalesce(sum(${inventory.quantity}), 0) < ${products.minStock}`
    : undefined;

  const baseQuery = db
    .select({
      id: products.id,
      sku: products.sku,
      barcode: products.barcode,
      name: products.name,
      description: products.description,
      categoryId: products.categoryId,
      categoryName: categories.name,
      categoryColor: categories.color,
      unit: products.unit,
      costPrice: products.costPrice,
      salePrice: products.salePrice,
      minStock: products.minStock,
      maxStock: products.maxStock,
      onHand: sum(inventory.quantity),
      createdAt: products.createdAt,
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .leftJoin(inventory, eq(inventory.productId, products.id))
    .where(where)
    .groupBy(
      products.id,
      products.sku,
      products.barcode,
      products.name,
      products.description,
      products.categoryId,
      categories.name,
      categories.color,
      products.unit,
      products.costPrice,
      products.salePrice,
      products.minStock,
      products.maxStock,
      products.createdAt,
    )
    .having(havingClause ?? sql`true`)
    .orderBy(desc(products.createdAt));

  const [rows, [totalRow]] = await Promise.all([
    baseQuery.limit(limit).offset(offset),
    db
      .select({ value: count() })
      .from(products)
      .where(where),
  ]);

  return json({
    data: rows.map((r) => ({ ...r, onHand: Number(r.onHand ?? 0) })),
    total: Number(totalRow?.value ?? rows.length),
  });
});

function parseProductBody(body: Record<string, unknown>) {
  const errors: Record<string, string> = {};
  const data: Record<string, unknown> = {};

  const sku = String(body.sku ?? "").trim();
  const barcode = String(body.barcode ?? "").trim();
  const name = String(body.name ?? "").trim();
  if (!sku) errors.sku = "SKU is required";
  if (!barcode) errors.barcode = "Barcode is required";
  if (!name) errors.name = "Product name is required";
  if (sku) data.sku = sku;
  if (barcode) data.barcode = barcode;
  if (name) data.name = name;

  if (body.description !== undefined)
    data.description = String(body.description ?? "").trim() || null;

  const categoryId = String(body.categoryId ?? "").trim();
  data.categoryId = categoryId || null;

  data.unit = String(body.unit ?? "pcs").trim() || "pcs";

  const cost = body.costPrice === "" ? 0 : Number(body.costPrice);
  const sale = body.salePrice === "" ? 0 : Number(body.salePrice);
  if (Number.isNaN(cost)) errors.costPrice = "Cost must be a number";
  else data.costPrice = String(cost.toFixed(2));
  if (Number.isNaN(sale)) errors.salePrice = "Sale price must be a number";
  else data.salePrice = String(sale.toFixed(2));

  const minS = Number(body.minStock);
  const maxS = Number(body.maxStock);
  data.minStock = Number.isNaN(minS) ? 0 : Math.max(0, Math.floor(minS));
  data.maxStock = Number.isNaN(maxS) ? 0 : Math.max(0, Math.floor(maxS));

  return { data, errors };
}

export const POST = withUser(async ({ req }) => {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return error("Invalid request body", 400);
  }
  const { data, errors } = parseProductBody(body);
  if (Object.keys(errors).length)
    return json({ error: "Validation failed", fields: errors }, 422);

  try {
    const [created] = await db
      .insert(products)
      .values(data as typeof products.$inferInsert)
      .returning();
    return json({ data: { ...created, onHand: 0 } }, 201);
  } catch (e) {
    const msg = (e as Error)?.message ?? "";
    if (msg.includes("unique") || msg.includes("duplicate")) {
      return error("A product with that SKU or barcode already exists", 409);
    }
    console.error("[products create]", e);
    return error("Failed to create product", 500);
  }
});
