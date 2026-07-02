"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ScanLine,
  Search,
  Plus,
  Minus,
  Trash2,
  PackageCheck,
  PackageX,
  ArrowDownToLine,
  ArrowUpFromLine,
  Camera,
  CheckCircle2,
  AlertTriangle,
  ScanBarcode,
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
} from "./ui";
import { useToast } from "./feedback";
import { apiFetch } from "@/lib/use-data";
import { cn, formatNumber, formatCurrency } from "@/lib/utils";

type ScanProduct = {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  unit: string;
  costPrice: string;
  salePrice: string;
  minStock: number;
  onHand: number;
};

type Line = {
  productId: string;
  sku: string;
  barcode: string;
  name: string;
  unit: string;
  price: string;
  quantity: number;
  available: number;
  locationId: string;
};

type Mode = "inbound" | "outbound";

interface Props {
  mode: Mode;
}

export function ScanWorkstation({ mode }: Props) {
  const isInbound = mode === "inbound";
  const [scanValue, setScanValue] = useState("");
  const [scanning, setScanning] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [warehouseId, setWarehouseId] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [partnerId, setPartnerId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);

  const toast = useToast();
  const scanInputRef = useRef<HTMLInputElement>(null);

  const { data: whData } = useSimpleFetch<{ id: string; label: string }[]>(
    "/api/resources/warehouses?minimal=1&limit=200",
  );
  const warehouses = whData ?? [];
  useEffect(() => {
    if (!warehouseId && warehouses.length) setWarehouseId(warehouses[0].id);
  }, [warehouseId, warehouses]);

  // Locations for the chosen warehouse (put-away / pick bins)
  const { data: locationsList } = useSimpleFetch<{
    id: string;
    code: string;
    warehouseId: string;
  }[]>(`/api/locations/by-warehouse?warehouseId=${warehouseId || "none"}`);

  const partnerResource = isInbound ? "suppliers" : "customers";
  const { data: partnersRaw } = useSimpleFetch<{ id: string; label: string }[]>(
    `/api/resources/${partnerResource}?minimal=1&limit=200`,
  );
  const partners = partnersRaw ?? [];

  const totalUnits = lines.reduce((s, l) => s + l.quantity, 0);
  const totalValue = lines.reduce((s, l) => s + l.quantity * Number(l.price), 0);
  const overPick = lines.filter((l) => !isInbound && l.quantity > l.available);

  const addLine = useCallback(
    (p: ScanProduct) => {
      setLines((prev) => {
        const existing = prev.find((l) => l.productId === p.id);
        if (existing) {
          return prev.map((l) =>
            l.productId === p.id ? { ...l, quantity: l.quantity + 1 } : l,
          );
        }
        const defaultLoc = locationsList && locationsList.length ? locationsList[0].id : "";
        const qty = isInbound ? 1 : Math.max(1, Math.min(p.minStock || 1, p.onHand || 1));
        return [
          {
            productId: p.id,
            sku: p.sku,
            barcode: p.barcode,
            name: p.name,
            unit: p.unit,
            price: isInbound ? p.costPrice : p.salePrice,
            quantity: qty,
            available: p.onHand,
            locationId: defaultLoc,
          },
          ...prev,
        ];
      });
    },
    [isInbound, locationsList],
  );

  async function handleScan(value: string) {
    const code = value.trim();
    if (!code) return;
    setScanning(true);
    const res = await apiFetch<{ found: boolean; product?: ScanProduct }>(
      `/api/scan?code=${encodeURIComponent(code)}`,
    );
    setScanning(false);
    setScanValue("");
    if (!res.ok || !res.data?.found || !res.data.product) {
      toast.error(`No product matches "${code}"`);
      return;
    }
    addLine(res.data.product);
    toast.success(`${res.data.product.name} added`);
    scanInputRef.current?.focus();
  }

  function updateQty(productId: string, delta: number) {
    setLines((prev) =>
      prev.map((l) =>
        l.productId === productId
          ? { ...l, quantity: Math.max(1, l.quantity + delta) }
          : l,
      ),
    );
  }

  function setQty(productId: string, raw: string) {
    const n = Math.max(1, Math.floor(Number(raw) || 1));
    setLines((prev) =>
      prev.map((l) => (l.productId === productId ? { ...l, quantity: n } : l)),
    );
  }

  function removeLine(productId: string) {
    setLines((prev) => prev.filter((l) => l.productId !== productId));
  }

  function clearAll() {
    setLines([]);
    setNotes("");
  }

  async function submit() {
    if (!warehouseId) {
      toast.error("Please choose a warehouse");
      return;
    }
    if (lines.length === 0) {
      toast.error("Add at least one product to the list");
      return;
    }
    if (overPick.length > 0) {
      toast.error(`Quantity exceeds available stock for ${overPick.length} item(s)`);
      return;
    }

    setSubmitting(true);
    const payload = {
      reference: reference || undefined,
      notes: notes || undefined,
      partnerId: partnerId || undefined,
      partnerType: partnerId ? (isInbound ? "supplier" : "customer") : undefined,
      lines: lines.map((l) => ({
        type: mode,
        productId: l.productId,
        warehouseId,
        locationId: l.locationId || undefined,
        quantity: l.quantity,
      })),
    };
    const t = toast.loading("Recording movement…");
    const res = await apiFetch("/api/movements", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setSubmitting(false);
    if (!res.ok) {
      toast.error(res.error || "Failed to record movement", t);
      return;
    }
    toast.success(
      `${isInbound ? "Inbound" : "Outbound"} recorded · ${totalUnits} units across ${lines.length} item(s)`,
      t,
    );
    clearAll();
    setReference("");
  }

  const Icon = isInbound ? ArrowDownToLine : ArrowUpFromLine;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
      {/* Left: scanner + list */}
      <div className="space-y-5 lg:col-span-3">
        <Card className="overflow-hidden">
          <div
            className={cn(
              "flex items-center gap-3 px-5 py-4 text-white",
              isInbound
                ? "bg-gradient-to-r from-emerald-600 to-emerald-500"
                : "bg-gradient-to-r from-rose-600 to-rose-500",
            )}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold">
                {isInbound ? "Inbound receiving" : "Outbound picking"}
              </h3>
              <p className="text-xs text-white/80">
                {isInbound
                  ? "Scan or enter barcodes to receive stock into the warehouse."
                  : "Scan items to pick and ship out of the warehouse."}
              </p>
            </div>
          </div>

          <div className="space-y-3 p-5">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <ScanLine
                  className={cn(
                    "pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2",
                    isInbound ? "text-emerald-400" : "text-rose-400",
                  )}
                />
                <Input
                  ref={scanInputRef}
                  value={scanValue}
                  onChange={(e) => setScanValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleScan(scanValue);
                    }
                  }}
                  placeholder="Scan barcode or type SKU, then Enter…"
                  className="h-12 pl-10 text-base"
                  autoFocus
                />
              </div>
              <Button
                size="lg"
                variant={isInbound ? "primary" : "danger"}
                onClick={() => handleScan(scanValue)}
                loading={scanning}
                className="h-12"
              >
                <ScanBarcode className="h-5 w-5" />
                Scan
              </Button>
            </div>
            <div className="flex items-center justify-between">
              <button
                onClick={() => setBrowseOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 hover:text-brand-700"
              >
                <Search className="h-3.5 w-3.5" />
                Or browse the product catalog
              </button>
              <CameraToggle onDetect={(code) => handleScan(code)} />
            </div>
          </div>
        </Card>

        {/* Lines */}
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h4 className="text-sm font-semibold text-slate-900">
              Items in this {isInbound ? "receipt" : "shipment"}
            </h4>
            {lines.length > 0 && (
              <button
                onClick={clearAll}
                className="text-xs font-medium text-slate-400 hover:text-rose-600"
              >
                Clear all
              </button>
            )}
          </div>

          {lines.length === 0 ? (
            <EmptyState
              icon={<ScanLine className="h-6 w-6" />}
              title="Nothing scanned yet"
              description={
                isInbound
                  ? "Scan a product barcode above to add it to this receipt."
                  : "Scan a product barcode above to add it to this shipment."
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {lines.map((l) => {
                const over = !isInbound && l.quantity > l.available;
                return (
                  <li key={l.productId} className="row-enter flex items-center gap-3 px-5 py-3">
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                        isInbound ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600",
                      )}
                    >
                      {isInbound ? (
                        <PackageCheck className="h-4.5 w-4.5" />
                      ) : (
                        <PackageX className="h-4.5 w-4.5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{l.name}</p>
                      <p className="text-xs text-slate-400">
                        {l.sku} · {isInbound ? "cost" : "price"} {formatCurrency(l.price)}
                      </p>
                      {!isInbound && (
                        <p className={cn("text-[11px]", over ? "font-medium text-rose-600" : "text-slate-400")}>
                          Available: {formatNumber(l.available)} {l.unit}
                          {over && " · exceeds stock"}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center rounded-lg border border-slate-200">
                      <button
                        onClick={() => updateQty(l.productId, -1)}
                        className="flex h-8 w-8 items-center justify-center text-slate-500 hover:bg-slate-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        value={l.quantity}
                        onChange={(e) => setQty(l.productId, e.target.value)}
                        className="h-8 w-12 border-x border-slate-200 text-center text-sm font-semibold text-slate-800 outline-none"
                      />
                      <button
                        onClick={() => updateQty(l.productId, 1)}
                        className="flex h-8 w-8 items-center justify-center text-slate-500 hover:bg-slate-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {isInbound && (
                      <Select
                        value={l.locationId}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x) =>
                              x.productId === l.productId
                                ? { ...x, locationId: e.target.value }
                                : x,
                            ),
                          )
                        }
                        className="hidden h-8 w-32 text-xs sm:block"
                      >
                        <option value="">Auto bin</option>
                        {(locationsList ?? []).map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            {loc.code}
                          </option>
                        ))}
                      </Select>
                    )}

                    <button
                      onClick={() => removeLine(l.productId)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* Right: summary / submit */}
      <div className="lg:col-span-2">
        <Card className="lg:sticky lg:top-20">
          <div className="border-b border-slate-100 px-5 py-4">
            <h4 className="text-sm font-semibold text-slate-900">Movement details</h4>
          </div>
          <div className="space-y-4 p-5">
            <Field label="Warehouse" required>
              <Select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                <option value="">Select warehouse…</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={isInbound ? "Supplier" : "Customer"}>
              <Select value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
                <option value="">Not specified</option>
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Reference">
              <Input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder={isInbound ? "PO-2026-0142" : "SO-2026-0388"}
              />
            </Field>

            <Field label="Notes">
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional remarks"
              />
            </Field>

            <div className="space-y-2 rounded-xl bg-slate-50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Items</span>
                <span className="font-semibold text-slate-900">{lines.length}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Total units</span>
                <span className="font-semibold text-slate-900">{formatNumber(totalUnits)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">{isInbound ? "Cost value" : "Sale value"}</span>
                <span className="font-semibold text-slate-900">{formatCurrency(totalValue)}</span>
              </div>
            </div>

            {overPick.length > 0 && (
              <div className="flex items-start gap-2 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 ring-1 ring-inset ring-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{overPick.length} item(s) exceed available stock and will be rejected.</span>
              </div>
            )}

            <Button
              className="w-full"
              size="lg"
              variant={isInbound ? "primary" : "danger"}
              onClick={submit}
              loading={submitting}
              disabled={lines.length === 0}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isInbound ? "Receive stock" : "Ship out stock"}
            </Button>
          </div>
        </Card>
      </div>

      <BrowseProductsModal
        open={browseOpen}
        onClose={() => setBrowseOpen(false)}
        mode={mode}
        onPick={(p) => {
          addLine(p);
          setBrowseOpen(false);
        }}
      />
    </div>
  );
}

/* --------- simple fetch hook (avoids loading flicker for dropdowns) --------- */
function useSimpleFetch<T>(url: string | null): { data: T | null } {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    let active = true;
    if (!url) {
      setData(null);
      return;
    }
    fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" })
      .then((r) => r.text())
      .then((text) => {
        if (!active || !text) return;
        try {
          const json = JSON.parse(text);
          setData((json?.data ?? json) as T);
        } catch {
          /* ignore */
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [url]);
  return { data };
}

/* --------- camera toggle using BarcodeDetector when available --------- */
function CameraToggle({ onDetect }: { onDetect: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const [supported, setSupported] = useState<boolean | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const anyWin = window as unknown as { BarcodeDetector?: unknown };
      setSupported(Boolean(anyWin.BarcodeDetector));
    }
  }, []);

  const stop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open || !supported) return;
    let cancelled = false;
    const anyWin = window as unknown as {
      BarcodeDetector?: new (opts?: { formats?: string[] }) => {
        detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]>;
      };
    };
    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const Detector = anyWin.BarcodeDetector;
        if (!Detector) return;
        const detector = new Detector();
        const tick = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            const found = await detector.detect(videoRef.current);
            if (found && found[0]?.rawValue) {
              onDetect(found[0].rawValue);
              stop();
              return;
            }
          } catch {
            /* ignore frame errors */
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        setSupported(false);
      }
    }
    start();
    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [open, supported, onDetect, stop]);

  if (supported === false) return null;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
      >
        <Camera className="h-3.5 w-3.5" />
        Use camera
      </button>
      <Modal open={open} onClose={stop} title="Scan with camera" size="sm">
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-xl bg-slate-900">
            <video ref={videoRef} className="h-56 w-full object-cover" muted playsInline />
            <div className="pointer-events-none absolute inset-6 rounded-lg border-2 border-white/60" />
          </div>
          <p className="text-center text-xs text-slate-400">
            Point the camera at a barcode. Detection runs locally on your device.
          </p>
        </div>
      </Modal>
    </>
  );
}

/* --------- product browser modal --------- */
function BrowseProductsModal({
  open,
  onClose,
  mode,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  mode: Mode;
  onPick: (p: ScanProduct) => void;
}) {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [pickedId, setPickedId] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  const url = `/api/products?limit=40${debounced ? `&search=${encodeURIComponent(debounced)}` : ""}`;
  const { data, loading } = useProductsLookup(url);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add product"
      description="Search the catalog and pick a product to add."
      size="lg"
    >
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, SKU or barcode…"
            className="pl-9"
            autoFocus
          />
        </div>
        <div className="max-h-[50vh] space-y-1.5 overflow-y-auto">
          {loading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 rounded-lg p-2">
                <Skeleton className="h-9 w-9 rounded-lg" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))
          ) : data.length === 0 ? (
            <EmptyState
              icon={<Search className="h-6 w-6" />}
              title="No products found"
              description="Try a different search term."
            />
          ) : (
            data.map((p) => {
              const isOut = mode === "outbound" && p.onHand <= 0;
              return (
                <button
                  key={p.id}
                  onMouseEnter={() => setPickedId(p.id)}
                  onMouseLeave={() => setPickedId(null)}
                  onClick={() => onPick(p)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg border p-2.5 text-left transition-colors",
                    pickedId === p.id ? "border-brand-300 bg-brand-50/50" : "border-transparent hover:bg-slate-50",
                  )}
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                    <ScanBarcode className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-400">
                      {p.sku} · on hand {formatNumber(p.onHand)} {p.unit}
                    </p>
                  </div>
                  {isOut ? (
                    <Badge tone="rose" dot>
                      Out
                    </Badge>
                  ) : (
                    <Plus className="h-4 w-4 text-brand-500" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}

function useProductsLookup(url: string) {
  const [state, setState] = useState<{ data: ScanProduct[]; loading: boolean }>({
    data: [],
    loading: true,
  });
  useEffect(() => {
    let active = true;
    setState((s) => ({ ...s, loading: true }));
    fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" })
      .then((r) => r.text())
      .then((text) => {
        if (!active || !text) return;
        try {
          const json = JSON.parse(text);
          setState({ data: (json.data ?? []) as ScanProduct[], loading: false });
        } catch {
          setState({ data: [], loading: false });
        }
      })
      .catch(() => setState({ data: [], loading: false }));
    return () => {
      active = false;
    };
  }, [url]);
  return state;
}
