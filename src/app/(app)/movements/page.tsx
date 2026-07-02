"use client";

import { useEffect, useState } from "react";
import {
  Search,
  ArrowDownToLine,
  ArrowUpFromLine,
  RefreshCw,
  TrendingUp,
  SlidersHorizontal,
  ArrowLeftRight,
  AlertCircle,
} from "lucide-react";
import {
  Button,
  Card,
  Input,
  Select,
  Badge,
  Skeleton,
  EmptyState,
} from "@/components/ui";
import { useToast } from "@/components/feedback";
import { useFetch } from "@/lib/use-data";
import { formatNumber, formatDateTime, cn } from "@/lib/utils";

type Movement = {
  id: string;
  type: "inbound" | "outbound" | "adjustment";
  quantity: number;
  reference: string | null;
  notes: string | null;
  createdAt: string;
  productSku: string;
  productName: string;
  unit: string;
  warehouseName: string;
  locationCode: string | null;
  userName: string | null;
  partnerName: string | null;
};

const TYPE_TABS = [
  { value: "", label: "All", icon: ArrowLeftRight },
  { value: "inbound", label: "Inbound", icon: ArrowDownToLine },
  { value: "outbound", label: "Outbound", icon: ArrowUpFromLine },
  { value: "adjustment", label: "Adjustments", icon: TrendingUp },
] as const;

export default function MovementsPage() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [type, setType] = useState<string>("");
  const [warehouse, setWarehouse] = useState("");
  const [days, setDays] = useState("30");
  const toast = useToast();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 280);
    return () => clearTimeout(t);
  }, [search]);

  const q = new URLSearchParams({ limit: "100" });
  if (debounced) q.set("search", debounced);
  if (type) q.set("type", type);
  if (warehouse) q.set("warehouseId", warehouse);
  if (days && days !== "all") q.set("days", days);
  const url = `/api/movements?${q.toString()}`;

  const { data, loading, error, reload } = useFetch<{ data: Movement[]; total: number }>(url, {
    deps: [debounced, type, warehouse, days],
  });
  const rows = data?.data ?? [];

  const { data: whData } = useFetch<{ data: { id: string; label: string }[] }>(
    "/api/resources/warehouses?minimal=1&limit=200",
  );
  const warehouses = whData?.data ?? [];

  const totals = rows.reduce(
    (acc, r) => {
      if (r.type === "inbound") acc.in += r.quantity;
      else if (r.type === "outbound") acc.out += r.quantity;
      return acc;
    },
    { in: 0, out: 0 },
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Stock movements</h2>
          <p className="text-sm text-slate-500">A complete, auditable history of every stock change.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => { reload(); toast.info("Refreshed"); }}>
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <MiniStat label="Records shown" value={loading ? null : formatNumber(rows.length)} tone="text-slate-900" />
        <MiniStat label="Inbound (units)" value={loading ? null : formatNumber(totals.in)} tone="text-emerald-600" />
        <MiniStat label="Outbound (units)" value={loading ? null : formatNumber(totals.out)} tone="text-rose-600" />
        <MiniStat label="Net change" value={loading ? null : formatNumber(totals.in - totals.out)} tone="text-brand-600" />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
          {TYPE_TABS.map((t) => {
            const active = type === t.value;
            return (
              <button
                key={t.value}
                onClick={() => setType(t.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  active ? "bg-brand-600 text-white" : "text-slate-500 hover:bg-slate-100",
                )}
              >
                <t.icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product or ref…" className="w-56 pl-9" />
          </div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-slate-400" />
            <Select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} className="w-40">
              <option value="">All sites</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.label}</option>
              ))}
            </Select>
          </div>
          <Select value={days} onChange={(e) => setDays(e.target.value)} className="w-32">
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="all">All time</option>
          </Select>
        </div>
      </div>

      <Card className="overflow-hidden">
        {error ? (
          <EmptyState icon={<AlertCircle className="h-6 w-6" />} title="Couldn't load movements" description={error} action={<Button variant="secondary" onClick={reload}>Try again</Button>} />
        ) : loading ? (
          <div className="divide-y divide-slate-100">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-3.5">
                <Skeleton className="h-9 w-9 rounded-lg" />
                <div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-48" /><Skeleton className="h-3 w-32" /></div>
                <Skeleton className="h-4 w-12" />
                <Skeleton className="h-3.5 w-24" />
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<ArrowLeftRight className="h-6 w-6" />}
            title="No movements found"
            description="Record inbound or outbound stock to build your movement history, or adjust your filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Location</th>
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-5 py-3 text-right">Qty</th>
                  <th className="px-5 py-3">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((m) => {
                  const inbound = m.type === "inbound";
                  const outbound = m.type === "outbound";
                  return (
                    <tr key={m.id} className="group transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{m.productName}</p>
                        <p className="text-xs text-slate-400">{m.productSku}{m.partnerName ? ` · ${m.partnerName}` : ""}</p>
                      </td>
                      <td className="px-5 py-3">
                        {inbound ? (
                          <Badge tone="green" dot>Inbound</Badge>
                        ) : outbound ? (
                          <Badge tone="rose" dot>Outbound</Badge>
                        ) : (
                          <Badge tone="amber" dot>Adjustment</Badge>
                        )}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        <p>{m.warehouseName}</p>
                        <p className="text-xs text-slate-400">{m.locationCode ? `Bin ${m.locationCode}` : "—"}{m.userName ? ` · ${m.userName}` : ""}</p>
                      </td>
                      <td className="px-5 py-3 text-slate-500">{m.reference ?? "—"}</td>
                      <td className="px-5 py-3 text-right">
                        <span className={cn("font-semibold", inbound ? "text-emerald-600" : outbound ? "text-rose-600" : "text-amber-600")}>
                          {inbound ? "+" : outbound ? "−" : ""}{formatNumber(m.quantity)}
                        </span>
                        <span className="ml-1 text-xs text-slate-400">{m.unit}</span>
                      </td>
                      <td className="px-5 py-3 text-slate-500">{formatDateTime(m.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string | null; tone: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-slate-400">{label}</p>
      {value === null ? <Skeleton className="mt-1.5 h-6 w-16" /> : <p className={cn("mt-0.5 text-xl font-semibold", tone)}>{value}</p>}
    </Card>
  );
}
