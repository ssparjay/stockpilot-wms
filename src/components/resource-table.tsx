"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Inbox,
  AlertCircle,
  type LucideIcon,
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
} from "./ui";
import { useToast, useConfirm } from "./feedback";
import { useFetch, apiFetch, safeParseJson } from "@/lib/use-data";
import { cn } from "@/lib/utils";
import type { FieldConfig } from "@/lib/resources-types";

export interface ColumnConfig {
  key: string;
  header: string;
  className?: string;
  badgeColor?: boolean;
}

export interface ClientResourceConfig {
  key: string;
  label: string;
  singularLabel: string;
  fields: FieldConfig[];
  columns: ColumnConfig[];
  icon?: LucideIcon;
}

type Row = Record<string, unknown> & { id: string };

export function ResourceTable({
  resource,
  config,
}: {
  resource: string;
  config: ClientResourceConfig;
}) {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const toast = useToast();
  const confirm = useConfirm();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 280);
    return () => clearTimeout(t);
  }, [search]);

  const url = `/api/resources/${resource}?limit=200${debounced ? `&search=${encodeURIComponent(debounced)}` : ""}`;
  const { data, loading, error, reload, setData } = useFetch<{ data: Row[]; total: number }>(url, {
    deps: [debounced],
  });
  const rows = data?.data ?? [];

  // Load async select option sets (e.g. warehouse list for locations)
  const asyncFields = config.fields.filter((f) => f.type === "asyncSelect");
  const [optionMaps, setOptionMaps] = useState<Record<string, Record<string, string>>>({});
  useEffect(() => {
    if (asyncFields.length === 0) return;
    let cancelled = false;
    Promise.all(
      asyncFields.map(async (f) => {
        const res = await fetch(
          `/api/resources/${f.asyncOptions!.resource}?minimal=1&limit=500`,
          { headers: { Accept: "application/json" }, cache: "no-store" },
        ).then((r) => r.text());
        const parsed = safeParseJson<{ data?: { id: string; label: string }[] }>(
          res,
        );
        const map: Record<string, string> = {};
        for (const o of parsed?.data ?? []) {
          map[o.id] = o.label;
        }
        return [f.key, map] as const;
      }),
    ).then((entries) => {
      if (!cancelled) setOptionMaps(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openCreate() {
    setEditing(null);
    const init: Record<string, string> = {};
    for (const f of config.fields) init[f.key] = f.default !== undefined ? String(f.default) : "";
    setForm(init);
    setFieldErrors({});
    setModalOpen(true);
  }

  function openEdit(row: Row) {
    setEditing(row);
    const init: Record<string, string> = {};
    for (const f of config.fields) {
      const v = row[f.key];
      init[f.key] = v === null || v === undefined ? "" : String(v);
    }
    setForm(init);
    setFieldErrors({});
    setModalOpen(true);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});
    const body: Record<string, unknown> = { ...form };
    // ensure asyncSelect empty -> omit
    for (const f of asyncFields) {
      if (!body[f.key]) body[f.key] = "";
    }

    const t = toast.loading(editing ? "Saving…" : "Creating…");
    const res = await apiFetch(
      editing ? `/api/resources/${resource}/${editing.id}` : `/api/resources/${resource}`,
      {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(body),
      },
    );

    if (!res.ok) {
      setSaving(false);
      toast.error(res.error || "Something went wrong", t);
      if (res.fields) setFieldErrors(res.fields);
      return;
    }

    const created = res.data as { data?: Row };
    const newRow = (created as any)?.data ?? created;
    if (editing) {
      const id = editing.id;
      setData({ data: rows.map((r) => (r.id === id ? { ...r, ...newRow } : r)), total: data?.total ?? rows.length });
      toast.success(`${config.singularLabel} updated`, t);
    } else {
      setData({ data: [{ ...(newRow as Row), __new: true }, ...rows], total: (data?.total ?? rows.length) + 1 });
      toast.success(`${config.singularLabel} created`, t);
    }
    setSaving(false);
    setModalOpen(false);
    reload();
  }

  async function onDelete(row: Row) {
    const ok = await confirm({
      title: `Delete ${config.singularLabel.toLowerCase()}?`,
      message: `This will permanently remove "${String(row[config.columns[0]?.key] ?? "")}". This action cannot be undone.`,
      confirmText: "Delete",
      tone: "danger",
    });
    if (!ok) return;

    const id = row.id;
    setData({ data: rows.filter((r) => r.id !== id), total: Math.max(0, (data?.total ?? rows.length) - 1) });
    const t = toast.loading("Deleting…");
    const res = await apiFetch(`/api/resources/${resource}/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error(res.error || "Failed to delete", t);
      reload();
    } else {
      toast.success(`${config.singularLabel} deleted`, t);
    }
  }

  const labelKey = config.columns[0]?.key;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${config.label.toLowerCase()}…`}
            className="pl-9"
          />
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New {config.singularLabel}
        </Button>
      </div>

      <Card className="overflow-hidden">
        {error ? (
          <EmptyState
            icon={<AlertCircle className="h-6 w-6" />}
            title="Couldn't load data"
            description={error}
            action={<Button variant="secondary" onClick={reload}>Try again</Button>}
          />
        ) : loading ? (
          <TableSkeleton cols={config.columns.length} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={config.icon ? <config.icon className="h-6 w-6" /> : <Inbox className="h-6 w-6" />}
            title={search ? `No results for "${search}"` : `No ${config.label.toLowerCase()} yet`}
            description={search ? "Try a different search term." : `Get started by creating your first ${config.singularLabel.toLowerCase()}.`}
            action={!search ? <Button onClick={openCreate}><Plus className="h-4 w-4" />New {config.singularLabel}</Button> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {config.columns.map((c) => (
                    <th key={c.key} className={cn("px-5 py-3 font-semibold", c.className)}>{c.header}</th>
                  ))}
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => {
                  const isNew = (row as any).__new;
                  return (
                    <tr key={row.id} className={cn("group transition-colors hover:bg-slate-50/70", isNew && "row-enter")}>
                      {config.columns.map((c) => {
                        const field = config.fields.find((f) => f.key === c.key);
                        const isAsync = field?.type === "asyncSelect";
                        const value = row[c.key];
                        let display: React.ReactNode = value === null || value === undefined ? "—" : String(value);
                        if (c.badgeColor) {
                          display = (
                            <Badge tone={String(row.color ?? "slate")} dot>
                              {String(value)}
                            </Badge>
                          );
                        } else if (isAsync && optionMaps[c.key]) {
                          display = String(optionMaps[c.key]?.[String(value)] ?? "—");
                        }
                        const isPrimary = c.key === labelKey;
                        return (
                          <td key={c.key} className={cn("px-5 py-3 align-middle", isPrimary ? "font-medium text-slate-900" : "text-slate-600", c.className)}>
                            {display}
                          </td>
                        );
                      })}
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-1 opacity-60 transition-opacity group-hover:opacity-100">
                          <button onClick={() => openEdit(row)} title="Edit" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-brand-50 hover:text-brand-600">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button onClick={() => onDelete(row)} title="Delete" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loading && !error && rows.length > 0 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
            <span>{rows.length} {rows.length === 1 ? config.singularLabel.toLowerCase() : config.label.toLowerCase()}</span>
            <span>{search ? `Filtered` : "Sorted by newest"}</span>
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${config.singularLabel.toLowerCase()}` : `New ${config.singularLabel.toLowerCase()}`}
        description={editing ? "Update the details below." : `Add a new ${config.singularLabel.toLowerCase()} to your masterfile.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="resource-form" loading={saving}>
              {editing ? "Save changes" : `Create ${config.singularLabel.toLowerCase()}`}
            </Button>
          </>
        }
      >
        <form id="resource-form" onSubmit={onSubmit} className="space-y-4">
          {config.fields.map((f) => {
            const error = fieldErrors[f.key];
            const common = { required: f.required, error };
            if (f.type === "textarea")
              return (
                <Field key={f.key} label={f.label} {...common}>
                  <Textarea value={form[f.key] ?? ""} placeholder={f.placeholder} invalid={Boolean(error)} onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))} />
                </Field>
              );
            if (f.type === "select")
              return (
                <Field key={f.key} label={f.label} {...common}>
                  <Select value={form[f.key] ?? ""} invalid={Boolean(error)} onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}>
                    <option value="">Select…</option>
                    {f.options?.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </Select>
                </Field>
              );
            if (f.type === "asyncSelect")
              return (
                <Field key={f.key} label={f.label} {...common}>
                  <Select value={form[f.key] ?? ""} invalid={Boolean(error)} onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}>
                    <option value="">Select…</option>
                    {Object.entries(optionMaps[f.key] ?? {}).map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </Select>
                </Field>
              );
            return (
              <Field key={f.key} label={f.label} {...common}>
                <Input
                  type={f.type === "number" ? "number" : f.type === "email" ? "email" : f.type === "tel" ? "tel" : "text"}
                  value={form[f.key] ?? ""}
                  placeholder={f.placeholder}
                  step={f.step}
                  min={f.min}
                  invalid={Boolean(error)}
                  onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}
                />
              </Field>
            );
          })}
        </form>
      </Modal>
    </div>
  );
}

function TableSkeleton({ cols }: { cols: number }) {
  return (
    <div className="divide-y divide-slate-100">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-3.5">
          {Array.from({ length: cols }).map((__, j) => (
            <Skeleton key={j} className="h-4 flex-1" style={{ maxWidth: j === 0 ? 200 : 140 }} />
          ))}
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}
