import { count, eq, ilike, or, desc, asc } from "drizzle-orm";
import { db } from "@/db";
import type { FieldType, FieldConfig } from "./resources-types";
export type { FieldType, FieldConfig };
import {
  categories,
  suppliers,
  customers,
  warehouses,
  locations,
  products,
  inventory,
  stockMovements,
} from "@/db/schema";

export interface RefCheck {
  label: string;
  count: (id: string) => Promise<number>;
}

export interface ResourceConfig {
  key: string;
  label: string;
  singularLabel: string;
  table: any;
  searchColumns: any[];
  orderColumn?: any;
  orderDir?: "asc" | "desc";
  fields: FieldConfig[];
  refs?: RefCheck[];
  /** Columns to render in the table (key + header + optional formatter token). */
  columns: { key: string; header: string; className?: string; badgeColor?: boolean }[];
}

export const CATEGORY_COLORS = [
  "slate",
  "indigo",
  "blue",
  "emerald",
  "amber",
  "rose",
  "violet",
  "cyan",
];

const colorOptions = CATEGORY_COLORS.map((c) => ({ value: c, label: c }));

export const resourceRegistry: Record<string, ResourceConfig> = {
  categories: {
    key: "categories",
    label: "Categories",
    singularLabel: "Category",
    table: categories,
    searchColumns: [categories.name],
    orderColumn: categories.createdAt,
    orderDir: "desc",
    columns: [
      { key: "name", header: "Name", badgeColor: true },
      { key: "description", header: "Description" },
    ],
    fields: [
      { key: "name", label: "Name", type: "text", required: true, placeholder: "e.g. Electronics" },
      { key: "description", label: "Description", type: "textarea", placeholder: "Optional notes" },
      { key: "color", label: "Color tag", type: "select", options: colorOptions, default: "slate" },
    ],
    refs: [
      {
        label: "products",
        count: (id) =>
          db
            .select({ value: count() })
            .from(products)
            .where(eq(products.categoryId, id))
            .then((r) => Number(r[0]?.value ?? 0)),
      },
    ],
  },
  suppliers: {
    key: "suppliers",
    label: "Suppliers",
    singularLabel: "Supplier",
    table: suppliers,
    searchColumns: [suppliers.name, suppliers.contactPerson, suppliers.email],
    orderColumn: suppliers.createdAt,
    orderDir: "desc",
    columns: [
      { key: "name", header: "Supplier" },
      { key: "contactPerson", header: "Contact" },
      { key: "email", header: "Email" },
      { key: "phone", header: "Phone" },
    ],
    fields: [
      { key: "name", label: "Company name", type: "text", required: true, placeholder: "Acme Supplies Inc." },
      { key: "contactPerson", label: "Contact person", type: "text", placeholder: "Jane Doe" },
      { key: "email", label: "Email", type: "email", placeholder: "orders@acme.com" },
      { key: "phone", label: "Phone", type: "tel", placeholder: "+1 555 0100" },
      { key: "address", label: "Address", type: "textarea", placeholder: "Street, City, ZIP" },
    ],
    refs: [
      {
        label: "inbound movements",
        count: (id) =>
          db
            .select({ value: count() })
            .from(stockMovements)
            .where(eq(stockMovements.partnerId, id))
            .then((r) => Number(r[0]?.value ?? 0)),
      },
    ],
  },
  customers: {
    key: "customers",
    label: "Customers",
    singularLabel: "Customer",
    table: customers,
    searchColumns: [customers.name, customers.contactPerson, customers.email],
    orderColumn: customers.createdAt,
    orderDir: "desc",
    columns: [
      { key: "name", header: "Customer" },
      { key: "contactPerson", header: "Contact" },
      { key: "email", header: "Email" },
      { key: "phone", header: "Phone" },
    ],
    fields: [
      { key: "name", label: "Customer name", type: "text", required: true, placeholder: "Northwind Traders" },
      { key: "contactPerson", label: "Contact person", type: "text", placeholder: "John Smith" },
      { key: "email", label: "Email", type: "email", placeholder: "sales@northwind.com" },
      { key: "phone", label: "Phone", type: "tel", placeholder: "+1 555 0142" },
      { key: "address", label: "Address", type: "textarea", placeholder: "Street, City, ZIP" },
    ],
    refs: [
      {
        label: "outbound movements",
        count: (id) =>
          db
            .select({ value: count() })
            .from(stockMovements)
            .where(eq(stockMovements.partnerId, id))
            .then((r) => Number(r[0]?.value ?? 0)),
      },
    ],
  },
  warehouses: {
    key: "warehouses",
    label: "Warehouses",
    singularLabel: "Warehouse",
    table: warehouses,
    searchColumns: [warehouses.name, warehouses.code],
    orderColumn: warehouses.createdAt,
    orderDir: "desc",
    columns: [
      { key: "name", header: "Warehouse" },
      { key: "code", header: "Code" },
      { key: "address", header: "Address" },
    ],
    fields: [
      { key: "name", label: "Name", type: "text", required: true, placeholder: "Main Distribution Center" },
      { key: "code", label: "Code", type: "text", required: true, placeholder: "WH-01" },
      { key: "address", label: "Address", type: "textarea", placeholder: "Street, City, ZIP" },
    ],
    refs: [
      {
        label: "locations",
        count: (id) =>
          db
            .select({ value: count() })
            .from(locations)
            .where(eq(locations.warehouseId, id))
            .then((r) => Number(r[0]?.value ?? 0)),
      },
      {
        label: "inventory & movements",
        count: (id) =>
          db
            .select({ value: count() })
            .from(inventory)
            .where(eq(inventory.warehouseId, id))
            .then((r) => Number(r[0]?.value ?? 0)),
      },
    ],
  },
  locations: {
    key: "locations",
    label: "Locations",
    singularLabel: "Location",
    table: locations,
    searchColumns: [locations.code, locations.zone],
    orderColumn: locations.createdAt,
    orderDir: "desc",
    columns: [
      { key: "code", header: "Bin code" },
      { key: "zone", header: "Zone" },
      { key: "warehouseId", header: "Warehouse" },
      { key: "description", header: "Description" },
    ],
    fields: [
      { key: "code", label: "Bin code", type: "text", required: true, placeholder: "A-01-03" },
      { key: "zone", label: "Zone", type: "text", placeholder: "A" },
      {
        key: "warehouseId",
        label: "Warehouse",
        type: "asyncSelect",
        required: true,
        asyncOptions: { resource: "warehouses", valueKey: "id", labelKey: "name" },
      },
      { key: "description", label: "Description", type: "textarea", placeholder: "Optional notes" },
    ],
    refs: [
      {
        label: "inventory",
        count: (id) =>
          db
            .select({ value: count() })
            .from(inventory)
            .where(eq(inventory.locationId, id))
            .then((r) => Number(r[0]?.value ?? 0)),
      },
    ],
  },
};

/** Serializable subset of a resource config, safe to pass from RSC to client. */
export function getClientConfig(resource: string) {
  const cfg = resourceRegistry[resource];
  if (!cfg) throw new Error("Unknown resource: " + resource);
  return {
    key: cfg.key,
    label: cfg.label,
    singularLabel: cfg.singularLabel,
    fields: cfg.fields,
    columns: cfg.columns,
  };
}

export function parseResourceBody(
  cfg: ResourceConfig,
  body: Record<string, unknown>,
): { data: Record<string, unknown>; errors: Record<string, string> } {
  const data: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  for (const field of cfg.fields) {
    const raw = body[field.key];
    if (field.type === "number") {
      const n = raw === undefined || raw === null || raw === "" ? undefined : Number(raw);
      if ((field.required || n !== undefined) && (Number.isNaN(n as number))) {
        errors[field.key] = `${field.label} must be a number`;
        continue;
      }
      if (n !== undefined) data[field.key] = n;
      continue;
    }
    const value = typeof raw === "string" ? raw.trim() : (raw as string | undefined);
    if (field.required && !value) {
      errors[field.key] = `${field.label} is required`;
      continue;
    }
    if (value !== undefined && value !== "") data[field.key] = value;
  }
  return { data, errors };
}

export async function buildSearchWhere(cfg: ResourceConfig, search: string | null) {
  if (!search || cfg.searchColumns.length === 0) return undefined;
  const term = `%${search}%`;
  const clauses = cfg.searchColumns.map((c) => ilike(c, term));
  return clauses.length === 1 ? clauses[0] : or(...clauses);
}

export { asc, desc };
