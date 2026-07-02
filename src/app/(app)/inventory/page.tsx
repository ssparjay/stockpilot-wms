"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Boxes,
  DollarSign,
  AlertTriangle,
  SlidersHorizontal,
  Pencil,
  AlertCircle,
} from "lucide-react";
import {
  Button,
  Card,
  Input,
  Select,
  Field,
  Badge,
  Skeleton,
  EmptyState,
  Modal,
  StockStatus,
} from "@/components/ui";
import { useToast } from "@/components/feedback";
import { useFetch, apiFetch } from "@/lib/use-data";
import { formatCurrency, formatNumber, cn } from "@/lib/utils";

type Status = "ok" | "low" | "out" | "over";
type Row = {
  id: string;
  productId: string;
  sku: string;
  barcode: string;
  name: string;
  unit: string;
  costPrice: string;
  minStock: number;
  maxStock: number;
  warehouseId: string;
  warehouseName: string;
  locationId: string | null;
  locationCode: string | null;
  quantity: number;
  stockValue: number;
  status: Status;
  updatedAt?: string;
};

function statusFor(qty: number, min: number, max: number): Status {
  if (qty <= 0) return "out";
  if (qty < min) return "low";
  if (max > 0 && qty > max) return "over";
  return "ok";
}

function InventoryInner() {
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [onlyLow, setOnlyLow] = useState(params.get("low") === "1");
  const [groupBy, setGroupBy] = useState<"bucket" | "product">("bucket");

  const [adjusting, setAdjusting] = useState<Row | null>(null);
  const [adjQty, setAdjQty] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [saving, setSaving] = useState(false);

  const toast = useToast();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 280);
    return () => clearTimeout(t);
  }, [search]);

  const q = new URLSearchParams({ limit: "500", groupBy });
  if (debounced) q.set("search", debounced);
  if (warehouse) q.set("warehouseId", warehouse);
  if (onlyLow) q.set("low", "1");
  const url = `/api/inventory?${q.toString()}`;

  const { data, loading, error, reload, setData } = useFetch<{ data: Row[]; total: number }>(url, {
    deps: [debounced, warehouse, onlyLow, groupBy],
  });
  const rows = data?.data ?? [];

  const { data: whData } = useFetch<{ data: { id: string; label: string }[] }>(
    "/api/resources/warehouses?minimal=1&limit=200",
  );
  const warehouses = whData?.data ?? [];

  const totalUnits = rows.reduce((s, r) => s + r.quantity, 0);
  const totalValue = rows.reduce((s, r) => s + r.stockValue, 0);
  const lowCount = rows.filter((r) => r.status === "low" || r.status === "out").length;

  function openAdjust(row: Row) {
    setAdjusting(row);
    setAdjQty(String(row.quantity));
    setAdjReason("Cycle count correction");
    setSaving(false);
  }

  async function submitAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!adjusting) return;
    setSaving(true);
    const t = toast.loading("Adjusting stock…");
    const res = await apiFetch("/api/inventory", {
      method: "PATCH",
      body: JSON.stringify({ id: adjusting.id, quantity: Number(adjQty), reason: adjReason }),
    });
    if (!res.ok) {
      setSaving(false);
      toast.error(res.error || "Failed to adjust", t);
      return;
    }
    const newQty = Number(adjQty);
    const status = statusFor(newQty, adjusting.minStock, adjusting.maxStock);
    if (groupBy === "bucket") {
      setData({
        data: rows.map((r) =>
          r.id === adjusting.id
            ? { ...r, quantity: newQty, stockValue: newQty * Number(r.costPrice), status }
            : r,
        ),
        total: data?.total ?? rows.length,
      });
    }
    toast.success("Stock adjusted", t);
    setSaving(false);
    setAdjusting(null);
    reload();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Inventory monitoring</h2>
          <p className="text-sm text-slate-500">Real-time stock levels across every location.</p>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
          {(["bucket", "product"] as const).map((g) => (
            <button
              key={g}
              onClick={() => setGroupBy(g)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                groupBy === g ? "bg-brand-600 text-white" : "text-slate-500 hover:bg-slate-100",
              )}
            >
              {g === "bucket" ? "By location" : "By product"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard icon={Boxes} tone="bg-violet-50 text-violet-600" label="Units on hand" value={loading ? null : formatNumber(totalUnits)} />
        <SummaryCard icon={DollarSign} tone="bg-emerald-50 text-emerald-600" label="Stock value" value={loading ? null : formatCurrency(totalValue)} />
        <SummaryCard icon={AlertTriangle} tone="bg-amber-50 text-amber-600" label="Low / out" value={loading ? null : formatNumber(lowCount)} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products, SKU or barcode…" className="pl-9" />
        </div>
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-slate-400" />
          <Select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} className="w-48">
            <option value="">All warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>{w.label}</option>
            ))}
          </Select>
        </div>
        <button
          onClick={() => setOnlyLow((v) => !v)}
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors",
            onlyLow ? "border-amber-300 bg-amber-50 text-amber-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
          )}
        >
          <AlertCircle className="h-4 w-4" />
          Low stock only
        </button>
      </div>

      <Card className="overflow-hidden">
        {error ? (
          <EmptyState icon={<AlertCircle className="h-6 w-6" />} title="Couldn't load inventory" description={error} action={<Button variant="secondary" onClick={reload}>Try again</Button>} />
        ) : loading ? (
          <div className="divide-y divide-slate-100">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-3.5">
                <Skeleton className="h-9 w-9 rounded-lg" />
                <div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-44" /><Skeleton className="h-3 w-28" /></div>
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Boxes className="h-6 w-6" />}
            title={search || warehouse || onlyLow ? "No matching inventory" : "No inventory yet"}
            description={search || warehouse || onlyLow ? "Try adjusting your filters." : "Record inbound stock to populate inventory."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Product</th>
                  {groupBy === "bucket" && <th className="px-5 py-3">Warehouse / Location</th>}
                  {groupBy === "product" && <th className="px-5 py-3">Category</th>}
                  <th className="px-5 py-3 text-right">Quantity</th>
                  <th className="px-5 py-3 text-right">Value</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="group transition-colors hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{r.name}</p>
                      <p className="text-xs text-slate-400">{r.sku}</p>
                    </td>
                    {groupBy === "bucket" ? (
                      <td className="px-5 py-3">
                        <p className="text-slate-700">{r.warehouseName}</p>
                        <p className="text-xs text-slate-400">{r.locationCode ? `Bin ${r.locationCode}` : "Unassigned"}</p>
                      </td>
                    ) : (
                      <td className="px-5 py-3"><Badge tone="slate">{(r as any).categoryName ?? "—"}</Badge></td>
                    )}
                    <td className="px-5 py-3 text-right">
                      <span className={cn("font-semibold", r.status === "out" ? "text-rose-600" : r.status === "low" ? "text-amber-600" : "text-slate-900")}>
                        {formatNumber(r.quantity)}
                      </span>
                      <span className="ml-1 text-xs text-slate-400">{r.unit}</span>
                    </td>
                    <td className="px-5 py-3 text-right text-slate-600">{formatCurrency(r.stockValue)}</td>
                    <td className="px-5 py-3"><StockStatus status={r.status} /></td>
                    <td className="px-5 py-3 text-right">
                      {groupBy === "bucket" ? (
                        <button onClick={() => openAdjust(r)} title="Stock take / adjust" className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-brand-600 opacity-70 hover:bg-brand-50 hover:opacity-100 group-hover:opacity-100">
                          <Pencil className="h-3.5 w-3.5" /> Adjust
                        </button>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && !error && rows.length > 0 && (
          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
            Showing {rows.length} {groupBy === "bucket" ? "inventory records" : "products"}
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(adjusting)}
        onClose={() => setAdjusting(null)}
        size="sm"
        title="Stock take"
        description={adjusting ? `${adjusting.name} · ${adjusting.warehouseName}` : ""}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjusting(null)}>Cancel</Button>
            <Button type="submit" form="adjust-form" loading={saving}>Save count</Button>
          </>
        }
      >
        <form id="adjust-form" onSubmit={submitAdjust} className="space-y-4">
          <div className="rounded-lg bg-slate-50 p-3 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Current on hand</span><span className="font-semibold text-slate-900">{adjusting ? formatNumber(adjusting.quantity) : "—"} {adjusting?.unit}</span></div>
            {adjusting && (
              <div className="mt-1 flex justify-between"><span className="text-slate-500">Reorder level</span><span className="text-slate-700">{adjusting.minStock}</span></div>
            )}
          </div>
          <Field label="Counted quantity" required>
            <Input type="number" min={0} value={adjQty} onChange={(e) => setAdjQty(e.target.value)} autoFocus />
          </Field>
          <Field label="Reason">
            <Input value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="e.g. damaged units, cycle count" />
          </Field>
        </form>
      </Modal>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  tone,
  label,
  value,
}: {
  icon: typeof Boxes;
  tone: string;
  label: string;
  value: string | null;
}) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <div className={cn("flex h-11 w-11 items-center justify-center rounded-xl", tone)}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-xs text-slate-400">{label}</p>
        {value === null ? <Skeleton className="mt-1 h-6 w-20" /> : <p className="text-xl font-semibold text-slate-900">{value}</p>}
      </div>
    </Card>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={null}>
      <InventoryInner />
    </Suspense>
  );
}
