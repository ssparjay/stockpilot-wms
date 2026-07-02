import "dotenv/config";
import { db } from "../src/db";
import { sql } from "drizzle-orm";
import { ensureSeeded } from "../src/lib/seed";

async function main() {
  console.log("🗑️  Clearing existing data…");
  await db.execute(
    sql`TRUNCATE users, categories, warehouses, locations, suppliers, customers, products, inventory, stock_movements RESTART IDENTITY CASCADE`,
  );
  console.log("🌱 Seeding via shared ensureSeeded()…");
  await ensureSeeded();
  console.log("\n✅ Seed complete!");
  console.log("   Login: admin@wms.dev / staff@wms.dev  ·  password: password123");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  });
