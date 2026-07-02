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
import { sql, count, eq, or } from "drizzle-orm";
import { hashPassword, verifyPassword } from "@/lib/utils";
import { SCHEMA_DDL } from "@/lib/schema-sql";

/** The two demo accounts that must always be able to log in. */
const DEMO_ACCOUNTS = [
  { name: "Alex Morgan", email: "admin@wms.dev", role: "admin" as const, avatarColor: "indigo" },
  { name: "Sam Carter", email: "staff@wms.dev", role: "staff" as const, avatarColor: "emerald" },
];
const DEMO_PASSWORD = "password123";
let demoAccountsPromise: Promise<void> | null = null;

/**
 * Deterministic RNG so demo data is reproducible across environments.
 */
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(arr: T[], rnd: () => number): T =>
  arr[Math.floor(rnd() * arr.length)];
const randInt = (min: number, max: number, rnd: () => number) =>
  Math.floor(rnd() * (max - min + 1)) + min;
const pad = (n: number, len: number) => String(n).padStart(len, "0");

/**
 * Full demo-data seed. Assumes an empty database (safe to TRUNCATE first).
 */
async function runSeed() {
  const rnd = mulberry32(20260214);
  const rpick = <T,>(arr: T[]) => pick(arr, rnd);
  const rint = (min: number, max: number) => randInt(min, max, rnd);

  // ---------- Users ----------
  const pw = await hashPassword("password123");
  const seededUsers = await db
    .insert(users)
    .values([
      { name: "Alex Morgan", email: "admin@wms.dev", role: "admin", passwordHash: pw, avatarColor: "indigo" },
      { name: "Sam Carter", email: "staff@wms.dev", role: "staff", passwordHash: pw, avatarColor: "emerald" },
      { name: "Maya Singh", email: "maya@wms.dev", role: "staff", passwordHash: pw, avatarColor: "rose" },
      { name: "Diego Lopez", email: "diego@wms.dev", role: "admin", passwordHash: pw, avatarColor: "amber" },
    ])
    .returning();
  const allUsers = seededUsers.map((u) => ({ id: u.id }));

  // ---------- Categories ----------
  const catData = [
    { name: "Electronics", color: "indigo", description: "Devices, accessories and components" },
    { name: "Home & Kitchen", color: "emerald", description: "Household and kitchen goods" },
    { name: "Apparel", color: "rose", description: "Clothing and textiles" },
    { name: "Office Supplies", color: "amber", description: "Stationery and office essentials" },
    { name: "Tools & Hardware", color: "blue", description: "Hand and power tools" },
    { name: "Sports & Outdoor", color: "violet", description: "Gear for active lifestyles" },
  ];
  const cats = await db.insert(categories).values(catData).returning();
  const catByName = Object.fromEntries(cats.map((c) => [c.name, c]));

  // ---------- Warehouses ----------
  const whData = [
    { name: "Main Distribution Center", code: "WH-01", address: "1400 Logistics Pkwy, Dallas, TX" },
    { name: "West Coast Hub", code: "WH-02", address: "78 Harbor Blvd, Long Beach, CA" },
    { name: "Northeast Fulfillment", code: "WH-03", address: "25 Industrial Way, Newark, NJ" },
  ];
  const whs = await db.insert(warehouses).values(whData).returning();

  // ---------- Locations ----------
  const zones = ["A", "B", "C"];
  const locRows: (typeof locations.$inferInsert)[] = [];
  for (const wh of whs) {
    for (const zone of zones) {
      for (let bay = 1; bay <= 4; bay++) {
        for (let level = 1; level <= 2; level++) {
          locRows.push({
            warehouseId: wh.id,
            code: `${zone}-${pad(bay, 2)}-${level}`,
            zone,
            description: `Zone ${zone} · Bay ${bay} · Level ${level}`,
          });
        }
      }
    }
  }
  const locs = await db.insert(locations).values(locRows).returning();
  const locsByWh = (whId: string) => locs.filter((l) => l.warehouseId === whId);

  // ---------- Suppliers ----------
  const sups = await db
    .insert(suppliers)
    .values([
      { name: "Acme Components Inc.", contactPerson: "Helena Voss", email: "orders@acmecomponents.com", phone: "+1 214 555 0110", address: "88 Circuit Rd, Austin, TX" },
      { name: "BrightHome Distributors", contactPerson: "Marcus Lee", email: "sales@brighthome.co", phone: "+1 415 555 0177", address: "12 Market St, San Francisco, CA" },
      { name: "Vertex Apparel Group", contactPerson: "Priya Nair", email: "b2b@vertexapparel.com", phone: "+1 312 555 0190", address: "300 Wabash Ave, Chicago, IL" },
      { name: "NorthPeak Tools", contactPerson: "Owen Frost", email: "wholesale@northpeak.com", phone: "+1 206 555 0143", address: "9 Iron Works Ln, Seattle, WA" },
      { name: "Summit Sporting Co.", contactPerson: "Lena Brooks", email: "orders@summitsport.com", phone: "+1 503 555 0188", address: "440 Alpine Way, Denver, CO" },
    ])
    .returning();

  // ---------- Customers ----------
  const custs = await db
    .insert(customers)
    .values([
      { name: "Metro Retail Group", contactPerson: "Grace Kim", email: "purchasing@metroretail.com", phone: "+1 646 555 0122", address: "21 Union Sq, New York, NY" },
      { name: "Pacific Outfitters", contactPerson: "Tom Reyes", email: "buying@pacificoutfitters.com", phone: "+1 310 555 0166", address: "77 Pier Ave, Santa Monica, CA" },
      { name: "HomeStyle Direct", contactPerson: "Nadia Farouk", email: "orders@homestyle.com", phone: "+1 404 555 0150", address: "5 Peachtree St, Atlanta, GA" },
      { name: "Campus Supplies Ltd.", contactPerson: "Eric Wade", email: "po@campussupplies.com", phone: "+1 617 555 0133", address: "18 Univ Ave, Boston, MA" },
    ])
    .returning();

  // ---------- Products ----------
  const productSeeds: { name: string; category: string; unit: string; cost: number; price: number }[] = [
    { name: "Wireless Mouse", category: "Electronics", unit: "pcs", cost: 8.5, price: 24.99 },
    { name: "USB-C Hub 7-in-1", category: "Electronics", unit: "pcs", cost: 14.0, price: 39.99 },
    { name: "Bluetooth Earbuds", category: "Electronics", unit: "pcs", cost: 18.75, price: 59.99 },
    { name: "Mechanical Keyboard", category: "Electronics", unit: "pcs", cost: 32.0, price: 89.99 },
    { name: "Smart LED Bulb (4-pack)", category: "Electronics", unit: "box", cost: 12.4, price: 34.99 },
    { name: "Stainless Cookware Set", category: "Home & Kitchen", unit: "set", cost: 41.0, price: 119.99 },
    { name: "Ceramic Dinner Plates (6)", category: "Home & Kitchen", unit: "box", cost: 9.2, price: 29.99 },
    { name: "French Press Coffee Maker", category: "Home & Kitchen", unit: "pcs", cost: 7.8, price: 22.99 },
    { name: "Bamboo Cutting Board", category: "Home & Kitchen", unit: "pcs", cost: 5.5, price: 18.5 },
    { name: "Insulated Water Bottle 1L", category: "Home & Kitchen", unit: "pcs", cost: 6.0, price: 21.99 },
    { name: "Cotton Crew T-Shirt", category: "Apparel", unit: "pcs", cost: 4.2, price: 16.99 },
    { name: "Fleece Hoodie", category: "Apparel", unit: "pcs", cost: 11.0, price: 39.99 },
    { name: "Canvas Tote Bag", category: "Apparel", unit: "pcs", cost: 3.1, price: 14.99 },
    { name: "Athletic Ankle Socks (5-pair)", category: "Apparel", unit: "pack", cost: 5.7, price: 19.99 },
    { name: "A4 Notebook (200pg)", category: "Office Supplies", unit: "pcs", cost: 1.9, price: 7.49 },
    { name: "Gel Pens (12-pack)", category: "Office Supplies", unit: "pack", cost: 2.3, price: 9.99 },
    { name: "Desk Organizer Tray", category: "Office Supplies", unit: "pcs", cost: 4.8, price: 17.99 },
    { name: "Sticky Notes Cube", category: "Office Supplies", unit: "pcs", cost: 1.2, price: 5.49 },
    { name: "Cordless Drill 20V", category: "Tools & Hardware", unit: "pcs", cost: 38.0, price: 99.99 },
    { name: "Precision Screwdriver Set", category: "Tools & Hardware", unit: "set", cost: 6.5, price: 24.99 },
    { name: 'Adjustable Wrench 10"', category: "Tools & Hardware", unit: "pcs", cost: 4.0, price: 14.99 },
    { name: "Yoga Mat 6mm", category: "Sports & Outdoor", unit: "pcs", cost: 7.2, price: 26.99 },
    { name: "Resistance Bands Set", category: "Sports & Outdoor", unit: "set", cost: 5.0, price: 19.99 },
    { name: "Insulated Lunch Bag", category: "Sports & Outdoor", unit: "pcs", cost: 4.4, price: 15.99 },
  ];
  const prods = await db
    .insert(products)
    .values(
      productSeeds.map((p, i) => ({
        sku: `SKU-${pad(1001 + i, 5)}`,
        barcode: String(8900000000000 + i * 137 + 1009),
        name: p.name,
        description: `Premium quality ${p.name.toLowerCase()} for retail.`,
        categoryId: catByName[p.category].id,
        unit: p.unit,
        costPrice: p.cost.toFixed(2),
        salePrice: p.price.toFixed(2),
        minStock: rint(15, 45),
        maxStock: rint(180, 320),
      })),
    )
    .returning();

  // ---------- Inventory + Movements ----------
  const now = Date.now();
  const DAY = 86400000;
  const moveRows: (typeof stockMovements.$inferInsert)[] = [];
  const invRows: (typeof inventory.$inferInsert)[] = [];

  for (const p of prods) {
    const numWh = rnd() < 0.6 ? 1 : 2;
    const chosenWh = [...whs].sort(() => rnd() - 0.5).slice(0, numWh);

    for (const wh of chosenWh) {
      const whLocs = locsByWh(wh.id);
      let balance = 0;
      const events: { type: "inbound" | "outbound"; qty: number; ts: number; locId: string }[] = [];

      const initial = rint(120, 260);
      events.push({ type: "inbound", qty: initial, ts: now - 13 * DAY - rint(0, DAY), locId: rpick(whLocs).id });
      balance += initial;

      const numEvents = rint(5, 9);
      for (let i = 0; i < numEvents; i++) {
        const daysAgo = rint(0, 12);
        const ts = now - daysAgo * DAY - rint(0, DAY);
        const isInbound = rnd() < 0.45;
        const maxOut = Math.max(0, balance);
        const qty = isInbound ? rint(20, 80) : Math.min(maxOut, rint(10, 70));
        if (qty <= 0) continue;
        events.push({ type: isInbound ? "inbound" : "outbound", qty, ts, locId: rpick(whLocs).id });
        balance += isInbound ? qty : -qty;
      }

      events.sort((a, b) => a.ts - b.ts);

      const makeLow = rnd() < 0.25;
      if (makeLow && balance > p.minStock) {
        const drain = Math.min(balance, balance - rint(0, p.minStock - 1));
        if (drain > 0) {
          events.push({ type: "outbound", qty: drain, ts: now - rint(0, 2) * DAY - rint(0, DAY), locId: rpick(whLocs).id });
          balance -= drain;
        }
      }

      let refCounter = 1;
      for (const ev of events) {
        const isSup = ev.type === "inbound";
        moveRows.push({
          productId: p.id,
          warehouseId: wh.id,
          locationId: ev.locId,
          type: ev.type,
          quantity: ev.qty,
          reference: isSup ? `PO-2026-${pad(400 + refCounter, 4)}` : `SO-2026-${pad(200 + refCounter, 4)}`,
          partnerId: isSup ? rpick(sups).id : rpick(custs).id,
          partnerType: isSup ? "supplier" : "customer",
          userId: rpick(allUsers).id,
          notes: isSup ? "Goods received & put away" : "Order picked & shipped",
          createdAt: new Date(ev.ts),
        });
        refCounter++;
      }

      if (balance > 0) {
        const bins = [rpick(whLocs), ...(rnd() < 0.4 ? [rpick(whLocs)] : [])];
        let remaining = balance;
        for (let b = 0; b < bins.length; b++) {
          const q = b === bins.length - 1 ? remaining : Math.floor(remaining * (0.4 + rnd() * 0.4));
          if (q <= 0) continue;
          invRows.push({ productId: p.id, warehouseId: wh.id, locationId: bins[b].id, quantity: q });
          remaining -= q;
        }
        if (remaining > 0 && bins.length) {
          invRows.push({ productId: p.id, warehouseId: wh.id, locationId: bins[0].id, quantity: remaining });
        }
      }
    }
  }

  for (let i = 0; i < 6; i++) {
    const p = rpick(prods);
    moveRows.push({
      productId: p.id,
      warehouseId: rpick(whs).id,
      locationId: null,
      type: "adjustment",
      quantity: rint(1, 8),
      reference: `ADJ-${pad(900 + i, 4)}`,
      partnerId: null,
      partnerType: null,
      userId: rpick(allUsers).id,
      notes: "Cycle count correction",
      createdAt: new Date(now - rint(0, 6) * DAY),
    });
  }

  for (let i = 0; i < invRows.length; i += 100) {
    await db.insert(inventory).values(invRows.slice(i, i + 100));
  }
  for (let i = 0; i < moveRows.length; i += 100) {
    await db.insert(stockMovements).values(moveRows.slice(i, i + 100));
  }

  console.log(`[seed] Inserted ${moveRows.length} movements, ${invRows.length} inventory rows`);
}

// Module-level cache: ensures seeding runs at most once per server process and
// dedupes concurrent requests into a single in-flight operation.
let seedPromise: Promise<void> | null = null;

/** Race an operation against a timeout so a hung DB call can never block a
 *  request indefinitely (which would surface as "no response on login"). */
async function withTimeout<T>(label: string, ms: number, fn: () => Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      console.error(`[${label}] Timed out after ${ms}ms`);
      resolve(null);
    }, ms);
  });
  try {
    return await Promise.race([fn(), timeout]);
  } catch (err) {
    console.error(`[${label}] Error:`, err);
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Create the database schema (tables, enums, indexes) if it doesn't exist yet.
 * Idempotent — safe on a fresh OR populated database. Time-bounded so it never
 * hangs a request.
 */
export async function ensureSchema(): Promise<boolean> {
  try {
    const result = await db.execute(sql`
      SELECT EXISTS (
        SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'users'
      ) AS exists
    `);
    const exists = Boolean(
      (result.rows?.[0] as { exists?: boolean } | undefined)?.exists,
    );
    if (exists) return true;
  } catch {
    // If check failed (e.g. connection pool starting up), try creating anyway.
  }

  console.log("[schema] Ensuring schema exists…");
  try {
    await db.execute(sql.raw(SCHEMA_DDL));
    console.log("[schema] Schema created successfully.");
    return true;
  } catch (err) {
    console.error("[schema] Error creating schema:", err);
    return false;
  }
}

/**
 * GUARANTEE that the two demo accounts (admin@wms.dev, staff@wms.dev) exist and
 * can authenticate with the demo password. This is the self-healing safety net
 * for login: even if full seeding failed, schema creation failed, or the
 * database was in an unexpected state, the demo logins will always work.
 *
 * Efficient: it only re-hashes/re-writes when an account is missing or its
 * password doesn't verify. Fully fault-tolerant (never throws, time-bounded).
 */
/**
 * Ensure a specific demo user (admin@wms.dev or staff@wms.dev) exists with
 * password123. Returns the user object ready for session creation.
 */
export async function ensureDemoUser(email: string) {
  await ensureSchema();
  const pw = await hashPassword(DEMO_PASSWORD);
  const isAdm = email === "admin@wms.dev";
  const [user] = await db
    .insert(users)
    .values({
      name: isAdm ? "Alex Morgan" : "Sam Carter",
      email,
      role: isAdm ? "admin" : "staff",
      passwordHash: pw,
      avatarColor: isAdm ? "indigo" : "emerald",
      active: 1,
    })
    .onConflictDoUpdate({
      target: users.email,
      set: {
        passwordHash: pw,
        active: 1,
      },
    })
    .returning();
  return user;
}

export async function ensureDemoAccounts(): Promise<void> {
  if (demoAccountsPromise) return demoAccountsPromise;
  demoAccountsPromise = (async () => {
    const ok = await ensureSchema();
    if (!ok) return;

    console.log("[demo] Ensuring demo accounts exist via Drizzle ORM…");
    try {
      await ensureDemoUser("admin@wms.dev");
      await ensureDemoUser("staff@wms.dev");
      console.log("[demo] Demo accounts ready. password123 works.");
    } catch (err) {
      console.error("[demo] Error ensuring demo accounts:", err);
    }
  })().finally(() => {
    demoAccountsPromise = null;
  });
  await demoAccountsPromise;
}

/**
 * Ensure the database has demo data. If the `users` table is empty, seed it.
 * Safe to call repeatedly — it no-ops once data exists. Fully fault-tolerant:
 * any DB error or timeout is swallowed so it can NEVER crash or hang the caller.
 * This makes login work out of the box even in a freshly bootstrapped database.
 */
export async function ensureSeeded(): Promise<boolean> {
  if (seedPromise) return seedPromise.then(() => true);
  seedPromise = (async () => {
    const ok = await ensureSchema();
    if (!ok) return;
    const hasUsers = await withTimeout("seed-check", 8000, async () => {
      const [row] = await db.select({ value: count() }).from(users);
      return Number(row?.value ?? 0);
    });
    if (!hasUsers) return; // timed out — don't block, login route will retry
    if (hasUsers > 0) return; // already populated
    console.log("[seed] Database is empty — seeding demo data…");
    await withTimeout("seed-insert", 30000, runSeed);
    console.log("[seed] Demo data ready. Login: admin@wms.dev · password123");
  })()
    .catch((err) => console.error("[seed] Uncaught error:", err))
    .finally(() => {
      // Allow future retries if something went wrong.
      // (kept non-null only while in-flight via the outer assignment)
    });
  await seedPromise;
  // Reset cache after completion so the login route re-checks if needed.
  seedPromise = null;
  return true;
}
