"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Package,
  AlertCircle,
  Filter,
} from "lucide-react";
import {
  Button,
  Card,
  Input,
  Select,
  Textarea,
  Field,
  Badge,
  Skeleton,
  EmptyState,
  Modal,
  StockStatus,
} from "@/components/ui";
import { useToast, useConfirm } from "@/components/feedback";
import { useFetch, apiFetch } from "@/lib/use-data";
import { formatCurrency, formatNumber, cn } from "@/lib/utils";

type Product = {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  description: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  unit: string;
  costPrice: string;
  salePrice: string;
  minStock: number;
  maxStock: number;
  onHand: number;
};

const EMPTY_FORM = {
  sku: "",
  barcode: "",
  name: "",
  description: "",
  categoryId: "",
  unit: "pcs",
  costPrice: "",
  salePrice: "",
  minStock: "0",
  maxStock: "0",
};

function statusOf(p: Product) {
  if (p.onHand <= 0) return "out" as const;
  if (p.onHand < p.minStock) return "low" as const;
  if (p.maxStock > 0 && p.onHand > p.maxStock) return "over" as const;
  return "ok" as const;
}

export default function ProductsPage() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const toast = useToast();
  const confirm = useConfirm();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 280);
    return () => clearTimeout(t);
  }, [search]);

  const params = new URLSearchParams({ limit: "300" });
  if (debounced) params.set("search", debounced);
  if (categoryFilter) params.set("categoryId", categoryFilter);
  if (onlyLow) params.set("low", "1");
  const url = `/api/products?${params.toString()}`;

  const { data, loading, error, reload, setData } = useFetch<{ data: Product[]; total: number }>(url, {
    deps: [debounced, categoryFilter, onlyLow],
  });
  const products = data?.data ?? [];

  const { data: catData } = useFetch<{ data: { id: string; label: string }[] }>(
    "/api/resources/categories?minimal=1&limit=200",
  );
  const categories = catData?.data ?? [];

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setErrors({});
    setModalOpen(true);
  }
  function openEdit(p: Product) {
    setEditing(p);
    setForm({
      sku: p.sku,
      barcode: p.barcode,
      name: p.name,
      description: p.description ?? "",
      categoryId: p.categoryId ?? "",
      unit: p.unit,
      costPrice: p.costPrice,
      salePrice: p.salePrice,
      minStock: String(p.minStock),
      maxStock: String(p.maxStock),
    });
    setErrors({});
    setModalOpen(true);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    const t = toast.loading(editing ? "Saving product…" : "Creating product…");
    const res = await apiFetch(editing ? `/api/products/${editing.id}` : "/api/products", {
      method: editing ? "PATCH" : "POST",
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      setSaving(false);
      toast.error(res.error || "Something went wrong", t);
      if (res.fields) setErrors(res.fields);
      return;
    }
    const created = ((res.data as any)?.data ?? res.data) as Product;
    if (editing) {
      setData({ data: products.map((p) => (p.id === editing.id ? { ...p, ...created } : p)), total: data?.total ?? products.length });
    } else {
      setData({ data: [{ ...created, onHand: 0, __new: true } as Product, ...products], total: (data?.total ?? products.length) + 1 });
    }
    toast.success(editing ? "Product updated" : "Product created", t);
    setSaving(false);
    setModalOpen(false);
    reload();
  }

  async function onDelete(p: Product) {
    const ok = await confirm({
      title: "Delete product?",
      message: `"${p.name}" (${p.sku}) will be permanently removed.`,
      confirmText: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    setData({ data: products.filter((x) => x.id !== p.id), total: Math.max(0, (data?.total ?? products.length) - 1) });
    const t = toast.loading("Deleting…");
    const res = await apiFetch(`/api/products/${p.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error(res.error || "Failed to delete", t);
      reload();
    } else {
      toast.success("Product deleted", t);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Products</h2>
          <p className="text-sm text-slate-500">Your full product catalog and SKUs.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New product
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, SKU or barcode…" className="pl-9" />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-44">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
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
          Low stock
        </button>
      </div>

      <Card className="overflow-hidden">
        {error ? (
          <EmptyState icon={<AlertCircle className="h-6 w-6" />} title="Couldn't load products" description={error} action={<Button variant="secondary" onClick={reload}>Try again</Button>} />
        ) : loading ? (
          <div className="divide-y divide-slate-100">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-3.5">
                <Skeleton className="h-9 w-9 rounded-lg" />
                <div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-48" /><Skeleton className="h-3 w-28" /></div>
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={<Package className="h-6 w-6" />}
            title={search || categoryFilter || onlyLow ? "No matching products" : "No products yet"}
            description={search || categoryFilter || onlyLow ? "Try adjusting your filters." : "Add your first product to start tracking inventory."}
            action={!search && !categoryFilter && !onlyLow ? <Button onClick={openCreate}><Plus className="h-4 w-4" />New product</Button> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3 text-right">Cost</th>
                  <th className="px-5 py-3 text-right">Price</th>
                  <th className="px-5 py-3 text-right">On hand</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => {
                  const isNew = (p as any).__new;
                  const status = statusOf(p);
                  return (
                    <tr key={p.id} className={cn("group transition-colors hover:bg-slate-50/70", isNew && "row-enter")}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                            <Package className="h-4.5 w-4.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">{p.name}</p>
                            <p className="text-xs text-slate-400">{p.sku} · {p.barcode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        {p.categoryName ? <Badge tone={p.categoryColor ?? "slate"}>{p.categoryName}</Badge> : <span className="text-slate-300">—</span>}
                      </td>
                      <td className="px-5 py-3 text-right text-slate-600">{formatCurrency(p.costPrice)}</td>
                      <td className="px-5 py-3 text-right font-medium text-slate-800">{formatCurrency(p.salePrice)}</td>
                      <td className="px-5 py-3 text-right">
                        <span className={cn("font-semibold", status === "out" ? "text-rose-600" : status === "low" ? "text-amber-600" : "text-slate-900")}>
                          {formatNumber(p.onHand)}
                        </span>
                        <span className="ml-1 text-xs text-slate-400">{p.unit}</span>
                      </td>
                      <td className="px-5 py-3"><StockStatus status={status} /></td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-1 opacity-60 transition-opacity group-hover:opacity-100">
                          <button onClick={() => openEdit(p)} title="Edit" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Pencil className="h-4 w-4" /></button>
                          <button onClick={() => onDelete(p)} title="Delete" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loading && !error && products.length > 0 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
            <span>Showing {products.length} product{products.length !== 1 ? "s" : ""}</span>
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        size="lg"
        title={editing ? "Edit product" : "New product"}
        description={editing ? "Update product details and pricing." : "Add a new SKU to your catalog."}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="product-form" loading={saving}>{editing ? "Save changes" : "Create product"}</Button>
          </>
        }
      >
        <form id="product-form" onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="SKU" required error={errors.sku}>
              <Input value={form.sku} onChange={(e) => setForm((s) => ({ ...s, sku: e.target.value }))} placeholder="SKU-00123" invalid={Boolean(errors.sku)} />
            </Field>
            <Field label="Barcode" required error={errors.barcode} help="Used by the scanner">
              <Input value={form.barcode} onChange={(e) => setForm((s) => ({ ...s, barcode: e.target.value }))} placeholder="8901234567890" invalid={Boolean(errors.barcode)} />
            </Field>
          </div>
          <Field label="Product name" required error={errors.name}>
            <Input value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} placeholder="Wireless Mouse" invalid={Boolean(errors.name)} />
          </Field>
          <Field label="Description">
            <Textarea value={form.description} onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))} placeholder="Short description" />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Category">
              <Select value={form.categoryId} onChange={(e) => setForm((s) => ({ ...s, categoryId: e.target.value }))}>
                <option value="">None</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Unit">
              <Input value={form.unit} onChange={(e) => setForm((s) => ({ ...s, unit: e.target.value }))} placeholder="pcs" />
            </Field>
            <Field label="Min stock" help="Reorder threshold">
              <Input type="number" min={0} value={form.minStock} onChange={(e) => setForm((s) => ({ ...s, minStock: e.target.value }))} />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Cost price" error={errors.costPrice}>
              <Input type="number" step="0.01" min={0} value={form.costPrice} onChange={(e) => setForm((s) => ({ ...s, costPrice: e.target.value }))} placeholder="0.00" invalid={Boolean(errors.costPrice)} />
            </Field>
            <Field label="Sale price" error={errors.salePrice}>
              <Input type="number" step="0.01" min={0} value={form.salePrice} onChange={(e) => setForm((s) => ({ ...s, salePrice: e.target.value }))} placeholder="0.00" invalid={Boolean(errors.salePrice)} />
            </Field>
            <Field label="Max stock" help="Overstock threshold">
              <Input type="number" min={0} value={form.maxStock} onChange={(e) => setForm((s) => ({ ...s, maxStock: e.target.value }))} />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}
