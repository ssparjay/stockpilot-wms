"use client";

import { useState } from "react";
import {
  Code2,
  Database,
  RefreshCw,
  Server,
  Play,
  CheckCircle2,
  AlertCircle,
  Cpu,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { Button, Card, Select, Textarea, Badge } from "@/components/ui";
import { useToast, useConfirm } from "@/components/feedback";
import { useFetch, apiFetch } from "@/lib/use-data";
import { cn } from "@/lib/utils";

type DevStatus = {
  status: string;
  database: { version: string; url: string };
  counts: Record<string, number>;
  runtime: { nodeVersion: string; environment: string; timestamp: string };
};

const SAMPLE_ENDPOINTS = [
  { method: "GET", path: "/api/dashboard", label: "Dashboard Metrics & Series" },
  { method: "GET", path: "/api/products?limit=5", label: "List Products (Top 5)" },
  { method: "GET", path: "/api/inventory?limit=5", label: "Inventory Levels (Top 5)" },
  { method: "GET", path: "/api/movements?limit=5", label: "Recent Movements (Top 5)" },
  { method: "GET", path: "/api/scan?code=SKU-01001", label: "Barcode/SKU Lookup (SKU-01001)" },
  { method: "GET", path: "/api/resources/warehouses", label: "Master Data: Warehouses" },
  { method: "GET", path: "/api/resources/categories", label: "Master Data: Categories" },
  { method: "GET", path: "/api/auth/me", label: "Current Authenticated Session" },
  { method: "GET", path: "/api/health", label: "System Healthcheck" },
];

export default function DevConsolePage() {
  const { data, loading, reload } = useFetch<DevStatus>("/api/dev/status");
  const toast = useToast();
  const confirm = useConfirm();

  const [selectedEndpoint, setSelectedEndpoint] = useState(SAMPLE_ENDPOINTS[0].path);
  const [testResponse, setTestResponse] = useState<string | null>(null);
  const [testStatus, setTestStatus] = useState<number | null>(null);
  const [testLoading, setTestLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function runApiTest() {
    setTestLoading(true);
    setTestResponse(null);
    setTestStatus(null);
    const start = performance.now();
    try {
      const res = await fetch(selectedEndpoint, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      const elapsed = Math.round(performance.now() - start);
      setTestStatus(res.status);
      const text = await res.text();
      try {
        const json = JSON.parse(text);
        setTestResponse(
          `// HTTP ${res.status} ${res.statusText} (${elapsed}ms)\n` +
            JSON.stringify(json, null, 2),
        );
      } catch {
        setTestResponse(
          `// HTTP ${res.status} ${res.statusText} (${elapsed}ms) [Text Response]\n` +
            text,
        );
      }
    } catch (err) {
      setTestResponse(`// Fetch Error\n` + (err as Error).message);
    } finally {
      setTestLoading(false);
    }
  }

  async function handleResetData() {
    const ok = await confirm({
      title: "Wipe and Re-seed Database?",
      message:
        "This will truncate all core tables and re-populate the database with realistic demo inventory, products, and movements. Your current session will remain active.",
      confirmText: "Reset Demo Data",
      tone: "danger",
    });
    if (!ok) return;

    setResetting(true);
    const t = toast.loading("Wiping database and re-seeding demo data…");
    const res = await apiFetch("/api/dev/status", {
      method: "POST",
      body: JSON.stringify({ action: "reset_seed" }),
    });
    setResetting(false);
    if (!res.ok) {
      toast.error(res.error || "Failed to reset database", t);
    } else {
      toast.success("Database wiped and demo data re-seeded!", t);
      reload();
      runApiTest();
    }
  }

  const endpointObj = SAMPLE_ENDPOINTS.find((e) => e.path === selectedEndpoint);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone="brand" dot>
              Admin Sandbox
            </Badge>
            <h2 className="text-xl font-semibold text-slate-900">
              Developer Console & API Explorer
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Inspect live PostgreSQL database counts, run live API testing queries, and manage demo data.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={reload} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            Refresh Status
          </Button>
          <Button variant="danger" size="sm" onClick={handleResetData} loading={resetting}>
            <RotateCcw className="h-4 w-4" />
            Reset Demo Data
          </Button>
        </div>
      </div>

      {/* Database & Runtime Overview */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center gap-3 text-brand-600">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                PostgreSQL Runtime
              </p>
              <p className="text-sm font-semibold text-slate-900">
                {data?.database.version ?? "Connecting…"}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-3 text-emerald-600">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Connection Pool
              </p>
              <p className="text-sm font-semibold text-slate-900">
                {data?.database.url ?? "Drizzle ORM over node-postgres"}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-3 text-violet-600">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Node.js & Runtime
              </p>
              <p className="text-sm font-semibold text-slate-900">
                {data?.runtime.nodeVersion ?? "Node.js"} ·{" "}
                <span className="capitalize">{data?.runtime.environment ?? "production"}</span>
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Live Table Row Counts */}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 bg-slate-50/60 px-5 py-3.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Live PostgreSQL Table Metrics
          </h3>
        </div>
        <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 sm:grid-cols-3 lg:grid-cols-5">
          {data?.counts
            ? Object.entries(data.counts).map(([table, count]) => (
                <div key={table} className="p-4 text-center">
                  <p className="text-xs font-medium uppercase text-slate-400">{table}</p>
                  <p className="mt-1 text-2xl font-bold text-slate-800">
                    {count.toLocaleString()}
                  </p>
                  <span className="text-[10px] text-slate-400">rows</span>
                </div>
              ))
            : Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="p-4 text-center">
                  <p className="text-xs font-medium text-slate-300">Loading</p>
                  <p className="mt-1 text-2xl font-bold text-slate-200">—</p>
                </div>
              ))}
        </div>
      </Card>

      {/* Interactive API Testing Playground */}
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Code2 className="h-5 w-5 text-brand-600" />
            <h3 className="text-base font-semibold text-slate-900">
              Interactive API Playground
            </h3>
          </div>
          <Badge tone="slate">Live Sandbox Requests</Badge>
        </div>
        <p className="mb-5 text-sm text-slate-500">
          Select an endpoint below to execute live HTTP requests against the backend server and inspect the response payload.
        </p>

        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-2">
              <span className="rounded-lg bg-brand-50 px-2.5 py-1.5 font-mono text-xs font-bold text-brand-700">
                {endpointObj?.method ?? "GET"}
              </span>
              <Select
                value={selectedEndpoint}
                onChange={(e) => setSelectedEndpoint(e.target.value)}
                className="flex-1 font-mono text-xs"
              >
                {SAMPLE_ENDPOINTS.map((ep) => (
                  <option key={ep.path} value={ep.path}>
                    {ep.label} ({ep.path})
                  </option>
                ))}
              </Select>
            </div>
            <Button onClick={runApiTest} loading={testLoading} size="md">
              <Play className="h-4 w-4 fill-current" />
              Send Request
            </Button>
          </div>

          {testStatus !== null && (
            <div className="flex items-center gap-2 text-xs font-medium">
              <span>Status:</span>
              <Badge tone={testStatus >= 200 && testStatus < 300 ? "green" : "rose"} dot>
                HTTP {testStatus}
              </Badge>
            </div>
          )}

          <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div className="mb-2 flex items-center justify-between border-b border-slate-800/80 pb-2 text-xs text-slate-400">
              <span className="font-mono">Output Payload</span>
              <span className="text-[10px] uppercase tracking-wider text-slate-500">JSON / Output</span>
            </div>
            <pre className="max-h-[380px] overflow-x-auto overflow-y-auto font-mono text-xs leading-relaxed text-emerald-400">
              {testLoading
                ? "// Sending HTTP GET request to server…"
                : testResponse ?? "// Click 'Send Request' above to test this endpoint."}
            </pre>
          </div>
        </div>
      </Card>

      {/* Developer Documentation Cards */}
      <Card className="p-6 bg-gradient-to-br from-brand-900 via-brand-950 to-slate-950 text-white">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="h-5 w-5 text-amber-400" />
          <h3 className="text-base font-semibold">StockPilot Developer Overview</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-white/80 leading-relaxed">
          <div className="rounded-xl bg-white/5 p-4 border border-white/10 space-y-1.5">
            <p className="font-semibold text-white">📦 Master Data Engine</p>
            <p>
              All core masterfile resources (Warehouses, Locations, Categories, Products, Suppliers, Customers) are backed by Drizzle ORM schemas in <code className="text-amber-300 font-mono">src/db/schema.ts</code>.
            </p>
            <p>
              Generic REST endpoints live at <code className="text-amber-300 font-mono">/api/resources/[resource]</code> with automated field validation and referential-integrity safe-delete protection.
            </p>
          </div>
          <div className="rounded-xl bg-white/5 p-4 border border-white/10 space-y-1.5">
            <p className="font-semibold text-white">🔄 Transactional Scanning Engine</p>
            <p>
              Inbound and Outbound scan events hit <code className="text-amber-300 font-mono">/api/movements</code>. Each movement creates immutable audit records and atomically updates inventory buckets via PostgreSQL transactions.
            </p>
            <p>
              Outbound picks validate stock availability and return strict <code className="text-rose-300 font-mono">HTTP 409</code> conflicts to prevent negative inventory or over-picking.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
