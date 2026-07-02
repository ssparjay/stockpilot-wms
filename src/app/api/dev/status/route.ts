import { db } from "@/db";
import {
  users,
  categories,
  warehouses,
  locations,
  suppliers,
  customers,
  products,
  inventory,
  stockMovements,
} from "@/db/schema";
import { count, sql } from "drizzle-orm";
import { json, error, withAdmin } from "@/lib/api";
import { ensureSeeded, ensureDemoAccounts } from "@/lib/seed";

export const dynamic = "force-dynamic";

export const GET = withAdmin(async () => {
  try {
    const [
      [uCount],
      [cCount],
      [wCount],
      [lCount],
      [sCount],
      [custCount],
      [pCount],
      [iCount],
      [mCount],
    ] = await Promise.all([
      db.select({ value: count() }).from(users),
      db.select({ value: count() }).from(categories),
      db.select({ value: count() }).from(warehouses),
      db.select({ value: count() }).from(locations),
      db.select({ value: count() }).from(suppliers),
      db.select({ value: count() }).from(customers),
      db.select({ value: count() }).from(products),
      db.select({ value: count() }).from(inventory),
      db.select({ value: count() }).from(stockMovements),
    ]);

    const dbVersionRes = await db.execute<{ version: string }>(
      sql`SELECT version();`,
    );
    const version =
      (dbVersionRes.rows?.[0] as { version?: string } | undefined)?.version ??
      "PostgreSQL";

    return json({
      status: "healthy",
      database: {
        version: version.split(" ")[0] + " " + (version.split(" ")[1] ?? ""),
        url: process.env.DATABASE_URL ? "Configured (PostgreSQL)" : "Not Set",
      },
      counts: {
        users: Number(uCount?.value ?? 0),
        categories: Number(cCount?.value ?? 0),
        warehouses: Number(wCount?.value ?? 0),
        locations: Number(lCount?.value ?? 0),
        suppliers: Number(sCount?.value ?? 0),
        customers: Number(custCount?.value ?? 0),
        products: Number(pCount?.value ?? 0),
        inventory: Number(iCount?.value ?? 0),
        movements: Number(mCount?.value ?? 0),
      },
      runtime: {
        nodeVersion: process.version,
        environment: process.env.NODE_ENV ?? "development",
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error("[dev status]", err);
    return error((err as Error).message, 500);
  }
});

export const POST = withAdmin(async ({ req }) => {
  let body: { action?: string };
  try {
    body = await req.json();
  } catch {
    return error("Invalid JSON body", 400);
  }

  if (body.action === "reset_seed") {
    try {
      await db.execute(
        sql`TRUNCATE users, categories, warehouses, locations, suppliers, customers, products, inventory, stock_movements RESTART IDENTITY CASCADE;`,
      );
      await ensureSeeded();
      await ensureDemoAccounts();
      return json({ ok: true, message: "Database wiped and demo data re-seeded successfully." });
    } catch (err) {
      console.error("[dev reset]", err);
      return error((err as Error).message, 500);
    }
  }

  return error("Unknown action", 400);
});
