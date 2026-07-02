import { db } from "@/db";
import {
  stockMovements,
  products,
  warehouses,
  locations,
  users,
  suppliers,
  customers,
  inventory,
} from "@/db/schema";
import {
  eq,
  and,
  ilike,
  or,
  desc,
  count,
  gte,
  lte,
  sql,
} from "drizzle-orm";
import { json, error, withUser } from "@/lib/api";
import { genReference } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const GET = withUser(async ({ req }) => {
  const url = new URL(req.url);
  const search = url.searchParams.get("search")?.trim() || null;
  const type = url.searchParams.get("type") || null;
  const warehouseId = url.searchParams.get("warehouseId") || null;
  const productId = url.searchParams.get("productId") || null;
  const days = url.searchParams.get("days");
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 50), 500);
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);

  const filters = [];
  if (type) filters.push(eq(stockMovements.type, type as "inbound" | "outbound" | "adjustment"));
  if (warehouseId) filters.push(eq(stockMovements.warehouseId, warehouseId));
  if (productId) filters.push(eq(stockMovements.productId, productId));
  if (search)
    filters.push(
      or(
        ilike(products.name, `%${search}%`),
        ilike(products.sku, `%${search}%`),
        ilike(stockMovements.reference, `%${search}%`),
      ),
    );
  if (days) {
    const d = new Date();
    d.setDate(d.getDate() - Number(days));
    filters.push(gte(stockMovements.createdAt, d));
  }
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (from) filters.push(gte(stockMovements.createdAt, new Date(from)));
  if (to) {
    const tEnd = new Date(to);
    tEnd.setHours(23, 59, 59, 999);
    filters.push(lte(stockMovements.createdAt, tEnd));
  }
  const where = filters.length ? and(...filters) : undefined;

  const [rows, [totalRow]] = await Promise.all([
    db
      .select({
        id: stockMovements.id,
        type: stockMovements.type,
        quantity: stockMovements.quantity,
        reference: stockMovements.reference,
        partnerType: stockMovements.partnerType,
        partnerId: stockMovements.partnerId,
        notes: stockMovements.notes,
        createdAt: stockMovements.createdAt,
        productId: stockMovements.productId,
        productSku: products.sku,
        productName: products.name,
        unit: products.unit,
        warehouseId: stockMovements.warehouseId,
        warehouseName: warehouses.name,
        locationCode: locations.code,
        userName: users.name,
        supplierName: suppliers.name,
        customerName: customers.name,
      })
      .from(stockMovements)
      .innerJoin(products, eq(stockMovements.productId, products.id))
      .innerJoin(warehouses, eq(stockMovements.warehouseId, warehouses.id))
      .leftJoin(locations, eq(stockMovements.locationId, locations.id))
      .leftJoin(users, eq(stockMovements.userId, users.id))
      .leftJoin(suppliers, eq(stockMovements.partnerId, suppliers.id))
      .leftJoin(customers, eq(stockMovements.partnerId, customers.id))
      .where(where)
      .orderBy(desc(stockMovements.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ value: count() }).from(stockMovements).where(where),
  ]);

  return json({
    data: rows.map((r) => ({
      ...r,
      partnerName:
        r.partnerType === "supplier"
          ? r.supplierName
          : r.partnerType === "customer"
            ? r.customerName
            : null,
    })),
    total: Number(totalRow?.value ?? rows.length),
  });
});

type MovementLine = {
  type: "inbound" | "outbound" | "adjustment";
  productId: string;
  warehouseId: string;
  locationId?: string | null;
  quantity: number;
  reference?: string | null;
  partnerId?: string | null;
  partnerType?: string | null;
  notes?: string | null;
};

function normaliseLine(input: Record<string, unknown>): {
  line: MovementLine;
  error?: string;
} {
  const type = input.type as MovementLine["type"];
  if (!["inbound", "outbound", "adjustment"].includes(type)) {
    return { line: null as never, error: "Invalid movement type" };
  }
  const productId = String(input.productId ?? "");
  const warehouseId = String(input.warehouseId ?? "");
  const quantity = Math.trunc(Number(input.quantity));
  if (!productId) return { line: null as never, error: "Product is required" };
  if (!warehouseId)
    return { line: null as never, error: "Warehouse is required" };
  if (Number.isNaN(quantity) || quantity === 0)
    return { line: null as never, error: "Quantity must be a non-zero number" };
  if ((type === "inbound" || type === "outbound") && quantity < 0)
    return { line: null as never, error: "Quantity must be positive" };

  return {
    line: {
      type,
      productId,
      warehouseId,
      locationId: input.locationId ? String(input.locationId) : null,
      quantity,
      reference: input.reference ? String(input.reference) : null,
      partnerId: input.partnerId ? String(input.partnerId) : null,
      partnerType: input.partnerType ? String(input.partnerType) : null,
      notes: input.notes ? String(input.notes) : null,
    },
  };
}

export const POST = withUser(async ({ req, user }) => {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return error("Invalid request body", 400);
  }

  const refBase =
    (body.reference as string | undefined) || genReference("MV");

  const rawLines = Array.isArray(body.lines)
    ? (body.lines as Record<string, unknown>[])
    : [body];

  if (!rawLines.length) return error("No movement lines provided", 400);

  const parsed = rawLines.map(normaliseLine);
  const bad = parsed.find((p) => p.error);
  if (bad?.error) return error(bad.error, 422);
  const lines = parsed.map((p) => p.line);

  try {
    const created = await db.transaction(async (tx) => {
      const results = [];
      for (const line of lines) {
        const [product] = await tx
          .select({ id: products.id, name: products.name, unit: products.unit })
          .from(products)
          .where(eq(products.id, line.productId))
          .limit(1);
        if (!product) throw new Error(`Product not found`);

        const [wh] = await tx
          .select({ id: warehouses.id })
          .from(warehouses)
          .where(eq(warehouses.id, line.warehouseId))
          .limit(1);
        if (!wh) throw new Error(`Warehouse not found`);

        // Gather all stock buckets for this product + warehouse (optionally
        // restricted to a single bin). When no bin is specified, outbound
        // picks deduct from ANY bucket so stock is found regardless of bin.
        const baseCond = and(
          eq(inventory.productId, line.productId),
          eq(inventory.warehouseId, line.warehouseId),
        );
        const buckets = await tx
          .select({
            id: inventory.id,
            quantity: inventory.quantity,
            locationId: inventory.locationId,
          })
          .from(inventory)
          .where(
            line.locationId
              ? and(baseCond, eq(inventory.locationId, line.locationId))
              : baseCond,
          );

        const currentQty = buckets.reduce(
          (s, b) => s + Number(b.quantity ?? 0),
          0,
        );
        const delta =
          line.type === "inbound"
            ? line.quantity
            : line.type === "outbound"
              ? -line.quantity
              : line.quantity; // adjustment signed
        const newQty = currentQty + delta;

        if (newQty < 0) {
          throw new Error(
            `Insufficient stock for ${product.name}. Available: ${currentQty} ${product.unit}.`,
          );
        }

        if (delta >= 0) {
          // Receive / positive adjustment: add to one bucket (specific bin, then
          // a null-location bucket, otherwise create a new bucket).
          const target =
            (line.locationId
              ? buckets.find((b) => b.locationId === line.locationId)
              : undefined) ?? buckets.find((b) => b.locationId === null);
          if (target) {
            await tx
              .update(inventory)
              .set({ quantity: Number(target.quantity) + delta, updatedAt: new Date() })
              .where(eq(inventory.id, target.id));
          } else {
            await tx.insert(inventory).values({
              productId: line.productId,
              warehouseId: line.warehouseId,
              locationId: line.locationId ?? null,
              quantity: delta,
            });
          }
        } else {
          // Outbound / negative adjustment: deduct across buckets (preferred bin
          // first when a location is specified) until the quantity is fulfilled.
          let remaining = Math.abs(delta);
          const ordered = [...buckets].sort((a, b) => {
            if (line.locationId) {
              if (a.locationId === line.locationId && b.locationId !== line.locationId) return -1;
              if (b.locationId === line.locationId && a.locationId !== line.locationId) return 1;
            }
            return 0;
          });
          for (const b of ordered) {
            if (remaining <= 0) break;
            const have = Number(b.quantity ?? 0);
            if (have <= 0) continue;
            const take = Math.min(have, remaining);
            await tx
              .update(inventory)
              .set({ quantity: have - take, updatedAt: new Date() })
              .where(eq(inventory.id, b.id));
            remaining -= take;
          }
        }

        const [row] = await tx
          .insert(stockMovements)
          .values({
            productId: line.productId,
            warehouseId: line.warehouseId,
            locationId: line.locationId ?? null,
            type: line.type,
            quantity: Math.abs(line.quantity),
            reference: line.reference || refBase,
            partnerId: line.partnerId ?? null,
            partnerType: line.partnerType ?? null,
            userId: user.id,
            notes: line.notes ?? null,
          })
          .returning();
        results.push(row);
      }
      return results;
    });

    return json({ data: created }, 201);
  } catch (e) {
    const msg = (e as Error)?.message ?? "Failed to record movement";
    console.error("[movements create]", e);
    if (msg.includes("Insufficient") || msg.includes("not found")) {
      return error(msg, 409);
    }
    return error(msg, 500);
  }
});
