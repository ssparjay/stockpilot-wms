"use client";

import { useFetch } from "@/lib/use-data";
import { useToast } from "@/components/feedback";
import {
  Package,
  Boxes,
  DollarSign,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Warehouse as WarehouseIcon,
  MapPin,
  RefreshCw,
  ArrowRight,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { Button, Card, Skeleton, Badge, EmptyState } from "@/components/ui";
import {
  formatCurrency,
  formatNumber,
  relativeTime,
  cn,
} from "@/lib/utils";
import Link from "next/link";

const COLOR_HEX: Record<string, string> = {
  slate: "#64748b",
  indigo: "#6366f1",
  blue: "#3b82f6",
  emerald: "#10b981",
  amber: "#f59e0b",
  rose: "#f43f5e",
  violet: "#8b5cf6",
  cyan: "#06b6d4",
  brand: "#2546ea",
};

type Stats = {
  products: number;
  totalUnits: number;
  totalValue: string;
  lowStockCount: number;
  warehouses: number;
  locations: number;
  todayInbound: number;
  todayOutbound: number;
};
type Series = { day: string; label: string; inbound: number; outbound: number };
type DashboardData = {
  stats: Stats;
  series: Series[];
  byCategory: { name: string; color: string; value: number }[];
  lowStock: { id: string; sku: string; name: string; minStock: number; onHand: number }[];
  recent: {
    id: string;
    type: "inbound" | "outbound" | "adjustment";
    quantity: number;
    reference: string | null;
    createdAt: string;
    productSku: string;
    productName: string;
    warehouseName: string;
    locationCode: string | null;
    userName: string | null;
  }[];
};

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  tone,
  loading,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  sub?: string;
  tone: string;
  loading?: boolean;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          {loading ? (
            <Skeleton className="mt-2 h-7 w-24" />
          ) : (
            <p className="mt-1 truncate text-2xl font-semibold text-slate-900">{value}</p>
          )}
          {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
        </div>
        <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", tone)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}

function MovementChart({ series, loading }: { series: Series[]; loading: boolean }) {
  const max = Math.max(1, ...series.flatMap((s) => [s.inbound, s.outbound]));
  return (
    <Card className="p-5">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Throughput</h3>
          <p className="text-xs text-slate-400">Inbound vs outbound · last 7 days</p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="flex items-center gap-1.5 text-slate-500">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Inbound
          </span>
          <span className="flex items-center gap-1.5 text-slate-500">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-400" /> Outbound
          </span>
        </div>
      </div>
      <div className="flex h-44 items-end justify-between gap-2">
        {loading
          ? Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="h-full flex-1" />)
          : series.map((s) => (
              <div key={s.day} className="group flex flex-1 flex-col items-center gap-2">
                <div className="flex h-full w-full items-end justify-center gap-1">
                  <div className="relative flex w-full max-w-[18px] items-end justify-center">
                    <div
                      className="w-full rounded-t bg-emerald-500 transition-all duration-500 group-hover:bg-emerald-600"
                      style={{ height: `${(s.inbound / max) * 100}%`, minHeight: s.inbound > 0 ? 4 : 0 }}
                      title={`Inbound: ${s.inbound}`}
                    />
                  </div>
                  <div className="relative flex w-full max-w-[18px] items-end justify-center">
                    <div
                      className="w-full rounded-t bg-rose-400 transition-all duration-500 group-hover:bg-rose-500"
                      style={{ height: `${(s.outbound / max) * 100}%`, minHeight: s.outbound > 0 ? 4 : 0 }}
                      title={`Outbound: ${s.outbound}`}
                    />
                  </div>
                </div>
                <span className="text-[10px] font-medium text-slate-400">{s.label}</span>
              </div>
            ))}
      </div>
    </Card>
  );
}

function CategoryDonut({
  data,
  loading,
}: {
  data: { name: string; color: string; value: number }[];
  loading: boolean;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  let acc = 0;
  const segments = data.map((d) => {
    const pct = total > 0 ? (d.value / total) * 100 : 0;
    const start = acc;
    acc += pct;
    return { ...d, start, end: acc, pct };
  });
  const gradient =
    segments.length && total > 0
      ? `conic-gradient(${segments
          .map((s) => `${COLOR_HEX[s.color] ?? "#64748b"} ${s.start}% ${s.end}%`)
          .join(", ")})`
      : "#e2e8f0";

  return (
    <Card className="p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-900">Stock value by category</h3>
        <p className="text-xs text-slate-400">Distribution of on-hand value</p>
      </div>
      {loading ? (
        <div className="flex items-center gap-6">
          <Skeleton className="h-32 w-32 rounded-full" />
          <div className="flex-1 space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-4 w-full" />
            ))}
          </div>
        </div>
      ) : data.length === 0 ? (
        <EmptyState title="No stock value yet" description="Add products and inventory to see the breakdown." />
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row">
          <div className="relative h-32 w-32 shrink-0">
            <div className="h-full w-full rounded-full" style={{ background: gradient }} />
            <div className="absolute inset-[18%] flex flex-col items-center justify-center rounded-full bg-white">
              <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Total</span>
              <span className="text-sm font-semibold text-slate-900">{formatCurrency(total)}</span>
            </div>
          </div>
          <div className="w-full flex-1 space-y-2">
            {segments.map((s) => (
              <div key={s.name} className="flex items-center gap-2.5 text-sm">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: COLOR_HEX[s.color] ?? "#64748b" }} />
                <span className="flex-1 truncate text-slate-600">{s.name}</span>
                <span className="font-medium text-slate-900">{formatCurrency(s.value)}</span>
                <span className="w-10 text-right text-xs text-slate-400">{s.pct.toFixed(0)}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

export default function DashboardPage() {
  const { data, loading, reload } = useFetch<DashboardData>("/api/dashboard");
  const toast = useToast();
  const stats = data?.stats;
  const s = stats;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Operations overview</h2>
          <p className="text-sm text-slate-500">A live snapshot of your warehouse activity.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => { reload(); toast.info("Refreshed dashboard"); }}>
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          Refresh
        </Button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Package}
          label="Products"
          value={s ? formatNumber(s.products) : "—"}
          sub="Active SKUs in catalog"
          tone="bg-brand-50 text-brand-600"
          loading={loading}
        />
        <StatCard
          icon={Boxes}
          label="Total units on hand"
          value={s ? formatNumber(s.totalUnits) : "—"}
          sub="Across all warehouses"
          tone="bg-violet-50 text-violet-600"
          loading={loading}
        />
        <StatCard
          icon={DollarSign}
          label="Stock value"
          value={s ? formatCurrency(s.totalValue) : "—"}
          sub="At cost price"
          tone="bg-emerald-50 text-emerald-600"
          loading={loading}
        />
        <StatCard
          icon={AlertTriangle}
          label="Low stock alerts"
          value={s ? formatNumber(s.lowStockCount) : "—"}
          sub="Items below minimum"
          tone="bg-amber-50 text-amber-600"
          loading={loading}
        />
      </div>

      {/* Today activity strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MiniStat icon={ArrowDownToLine} tone="text-emerald-600 bg-emerald-50" label="Inbound today" value={s ? formatNumber(s.todayInbound) : "—"} loading={loading} />
        <MiniStat icon={ArrowUpFromLine} tone="text-rose-600 bg-rose-50" label="Outbound today" value={s ? formatNumber(s.todayOutbound) : "—"} loading={loading} />
        <MiniStat icon={WarehouseIcon} tone="text-brand-600 bg-brand-50" label="Warehouses" value={s ? formatNumber(s.warehouses) : "—"} loading={loading} />
        <MiniStat icon={MapPin} tone="text-cyan-600 bg-cyan-50" label="Locations" value={s ? formatNumber(s.locations) : "—"} loading={loading} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <MovementChart series={data?.series ?? []} loading={loading} />
        </div>
        <div className="lg:col-span-2">
          <CategoryDonut data={data?.byCategory ?? []} loading={loading} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Recent movements */}
        <Card className="lg:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">Recent activity</h3>
            <Link href="/movements" className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 px-5 py-3">
                    <Skeleton className="h-9 w-9 rounded-lg" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-40" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                    <Skeleton className="h-3.5 w-12" />
                  </div>
                ))
              : data && data.recent.length > 0
                ? data.recent.map((m) => {
                    const inbound = m.type === "inbound";
                    return (
                      <div key={m.id} className="row-enter flex items-center gap-3 px-5 py-3">
                        <div
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                            inbound ? "bg-emerald-50 text-emerald-600" : m.type === "outbound" ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-600",
                          )}
                        >
                          {inbound ? <ArrowDownToLine className="h-4 w-4" /> : m.type === "outbound" ? <ArrowUpFromLine className="h-4 w-4" /> : <TrendingUp className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800">
                            {m.productName}
                            <span className="ml-1.5 font-normal text-slate-400">· {m.productSku}</span>
                          </p>
                          <p className="truncate text-xs text-slate-400">
                            {m.warehouseName}
                            {m.locationCode ? ` · ${m.locationCode}` : ""}
                            {m.userName ? ` · ${m.userName}` : ""}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className={cn("text-sm font-semibold", inbound ? "text-emerald-600" : "text-rose-600")}>
                            {inbound ? "+" : m.type === "outbound" ? "−" : ""}{formatNumber(m.quantity)}
                          </p>
                          <p className="text-[11px] text-slate-400">{relativeTime(m.createdAt)}</p>
                        </div>
                      </div>
                    );
                  })
                : (
                  <EmptyState
                    icon={<ArrowDownToLine className="h-6 w-6" />}
                    title="No movements yet"
                    description="Record inbound or outbound stock to see activity here."
                  />
                )}
          </div>
        </Card>

        {/* Low stock */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Reorder alerts</h3>
              {data && data.lowStock.length > 0 && (
                <Badge tone="amber" dot>{data.lowStock.length}</Badge>
              )}
            </div>
            <Link href="/inventory?low=1" className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700">
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 px-5 py-3">
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-32" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                    <Skeleton className="h-5 w-12" />
                  </div>
                ))
              : data && data.lowStock.length > 0
                ? data.lowStock.map((p) => (
                    <div key={p.id} className="flex items-center gap-3 px-5 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-800">{p.name}</p>
                        <p className="text-xs text-slate-400">SKU {p.sku} · min {p.minStock}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-rose-600">{p.onHand}</p>
                        <p className="text-[11px] text-slate-400">on hand</p>
                      </div>
                    </div>
                  ))
                : (
                  <EmptyState
                    icon={<Package className="h-6 w-6" />}
                    title="All stocked up"
                    description="No products are below their minimum threshold."
                  />
                )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function MiniStat({
  icon: Icon,
  tone,
  label,
  value,
  loading,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: string;
  loading?: boolean;
}) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <div className={cn("flex h-10 w-10 items-center justify-center rounded-lg", tone)}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-xs text-slate-400">{label}</p>
        {loading ? <Skeleton className="mt-1 h-5 w-12" /> : <p className="text-lg font-semibold text-slate-900">{value}</p>}
      </div>
    </Card>
  );
}
