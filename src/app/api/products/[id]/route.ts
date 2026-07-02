import { db } from "@/db";
import { products, inventory, stockMovements } from "@/db/schema";
import { eq, count } from "drizzle-orm";
import { json, error, withUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export const PATCH = withUser(async ({ params, req }) => {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return error("Invalid request body", 400);
  }

  const data: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  if (body.sku !== undefined) {
    const v = String(body.sku).trim();
    if (!v) errors.sku = "SKU is required";
    else data.sku = v;
  }
  if (body.barcode !== undefined) {
    const v = String(body.barcode).trim();
    if (!v) errors.barcode = "Barcode is required";
    else data.barcode = v;
  }
  if (body.name !== undefined) {
    const v = String(body.name).trim();
    if (!v) errors.name = "Name is required";
    else data.name = v;
  }
  if (body.description !== undefined)
    data.description = String(body.description).trim() || null;
  if (body.categoryId !== undefined)
    data.categoryId = String(body.categoryId).trim() || null;
  if (body.unit !== undefined) data.unit = String(body.unit).trim() || "pcs";
  if (body.costPrice !== undefined) {
    const n = body.costPrice === "" ? 0 : Number(body.costPrice);
    if (Number.isNaN(n)) errors.costPrice = "Cost must be a number";
    else data.costPrice = String(n.toFixed(2));
  }
  if (body.salePrice !== undefined) {
    const n = body.salePrice === "" ? 0 : Number(body.salePrice);
    if (Number.isNaN(n)) errors.salePrice = "Sale price must be a number";
    else data.salePrice = String(n.toFixed(2));
  }
  if (body.minStock !== undefined) {
    const n = Number(body.minStock);
    data.minStock = Number.isNaN(n) ? 0 : Math.max(0, Math.floor(n));
  }
  if (body.maxStock !== undefined) {
    const n = Number(body.maxStock);
    data.maxStock = Number.isNaN(n) ? 0 : Math.max(0, Math.floor(n));
  }

  if (Object.keys(errors).length)
    return json({ error: "Validation failed", fields: errors }, 422);

  try {
    const [updated] = await db
      .update(products)
      .set(data as Partial<typeof products.$inferInsert>)
      .where(eq(products.id, params.id))
      .returning();
    if (!updated) return error("Product not found", 404);
    return json({ data: updated });
  } catch (e) {
    const msg = (e as Error)?.message ?? "";
    if (msg.includes("unique") || msg.includes("duplicate")) {
      return error("A product with that SKU or barcode already exists", 409);
    }
    console.error("[products update]", e);
    return error("Failed to update product", 500);
  }
});

export const DELETE = withUser(async ({ params }) => {
  const [invUsage] = await db
    .select({ value: count() })
    .from(inventory)
    .where(eq(inventory.productId, params.id));
  if (Number(invUsage?.value ?? 0) > 0) {
    return error(
      "Cannot delete: this product still has stock on hand. Adjust inventory to zero first.",
      409,
    );
  }
  const [movUsage] = await db
    .select({ value: count() })
    .from(stockMovements)
    .where(eq(stockMovements.productId, params.id));
  if (Number(movUsage?.value ?? 0) > 0) {
    return error(
      "Cannot delete: this product has movement history. Consider deactivating instead.",
      409,
    );
  }
  try {
    const [deleted] = await db
      .delete(products)
      .where(eq(products.id, params.id))
      .returning();
    if (!deleted) return error("Product not found", 404);
    return json({ ok: true });
  } catch (e) {
    console.error("[products delete]", e);
    return error("Failed to delete product", 500);
  }
});
