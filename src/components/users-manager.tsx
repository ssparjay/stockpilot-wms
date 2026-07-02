"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  UserCog,
  Shield,
  ShieldCheck,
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
} from "./ui";
import { useToast, useConfirm } from "./feedback";
import { useFetch, apiFetch } from "@/lib/use-data";
import { cn, initials, formatDate } from "@/lib/utils";

type User = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "staff";
  avatarColor: string;
  active: number;
  createdAt: string;
};

const avatarBg: Record<string, string> = {
  indigo: "bg-indigo-500",
  blue: "bg-blue-500",
  emerald: "bg-emerald-500",
  rose: "bg-rose-500",
  amber: "bg-amber-500",
  violet: "bg-violet-500",
  cyan: "bg-cyan-500",
  slate: "bg-slate-500",
};

const EMPTY = { name: "", email: "", role: "staff", password: "", active: "1" };

export function UsersManager({ currentUserId }: { currentUserId: string }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState({ ...EMPTY });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const toast = useToast();
  const confirm = useConfirm();

  const { data, loading, error, reload, setData } = useFetch<{ data: User[] }>(
    "/api/users",
  );
  const users = data?.data ?? [];

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY });
    setErrors({});
    setModalOpen(true);
  }
  function openEdit(u: User) {
    setEditing(u);
    setForm({ name: u.name, email: u.email, role: u.role, password: "", active: String(u.active) });
    setErrors({});
    setModalOpen(true);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    const body: Record<string, unknown> = {
      name: form.name,
      email: form.email,
      role: form.role,
      active: form.active === "1",
    };
    if (form.password) body.password = form.password;

    const t = toast.loading(editing ? "Saving user…" : "Creating user…");
    const res = await apiFetch(editing ? `/api/users/${editing.id}` : "/api/users", {
      method: editing ? "PATCH" : "POST",
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      setSaving(false);
      toast.error(res.error || "Something went wrong", t);
      if (res.fields) setErrors(res.fields);
      return;
    }
    const created = ((res.data as any)?.data ?? res.data) as User;
    if (editing) {
      setData({ data: users.map((u) => (u.id === editing.id ? { ...u, ...created } : u)) });
    } else {
      setData({ data: [{ ...created, __new: true } as User, ...users] });
    }
    toast.success(editing ? "User updated" : "User created", t);
    setSaving(false);
    setModalOpen(false);
    reload();
  }

  async function onDelete(u: User) {
    const ok = await confirm({
      title: "Delete user?",
      message: `${u.name} (${u.email}) will lose access immediately.`,
      confirmText: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    setData({ data: users.filter((x) => x.id !== u.id) });
    const t = toast.loading("Deleting…");
    const res = await apiFetch(`/api/users/${u.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error(res.error || "Failed to delete", t);
      reload();
    } else {
      toast.success("User deleted", t);
    }
  }

  async function toggleActive(u: User) {
    const next = u.active === 1 ? 0 : 1;
    setData({ data: users.map((x) => (x.id === u.id ? { ...x, active: next } : x)) });
    const res = await apiFetch(`/api/users/${u.id}`, {
      method: "PATCH",
      body: JSON.stringify({ active: next === 1 }),
    });
    if (!res.ok) {
      toast.error("Failed to update status");
      reload();
    } else {
      toast.success(`${u.name} ${next === 1 ? "activated" : "deactivated"}`);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New user
        </Button>
      </div>

      <Card className="overflow-hidden">
        {error ? (
          <EmptyState icon={<AlertCircle className="h-6 w-6" />} title="Couldn't load users" description={error} action={<Button variant="secondary" onClick={reload}>Try again</Button>} />
        ) : loading ? (
          <div className="divide-y divide-slate-100">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-3.5">
                <Skeleton className="h-9 w-9 rounded-full" />
                <div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-40" /><Skeleton className="h-3 w-28" /></div>
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
            ))}
          </div>
        ) : users.length === 0 ? (
          <EmptyState icon={<UserCog className="h-6 w-6" />} title="No users" description="Create your first user account." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">User</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Created</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isNew = (u as any).__new;
                  const isSelf = u.id === currentUserId;
                  return (
                    <tr key={u.id} className={cn("group transition-colors hover:bg-slate-50/70", isNew && "row-enter")}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white", avatarBg[u.avatarColor] ?? avatarBg.indigo)}>
                            {initials(u.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">
                              {u.name}
                              {isSelf && <span className="ml-1.5 text-xs font-normal text-brand-600">(you)</span>}
                            </p>
                            <p className="truncate text-xs text-slate-400">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        {u.role === "admin" ? (
                          <Badge tone="brand"><ShieldCheck className="h-3 w-3" /> Admin</Badge>
                        ) : (
                          <Badge tone="slate"><Shield className="h-3 w-3" /> Staff</Badge>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <button
                          onClick={() => !isSelf && toggleActive(u)}
                          disabled={isSelf}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
                            u.active === 1 ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-100 text-slate-500 ring-slate-200",
                            !isSelf && "cursor-pointer hover:opacity-80",
                          )}
                          title={isSelf ? "You cannot deactivate yourself" : "Toggle status"}
                        >
                          <span className={cn("h-1.5 w-1.5 rounded-full", u.active === 1 ? "bg-emerald-500" : "bg-slate-400")} />
                          {u.active === 1 ? "Active" : "Inactive"}
                        </button>
                      </td>
                      <td className="px-5 py-3 text-slate-500">{formatDate(u.createdAt)}</td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-1 opacity-60 transition-opacity group-hover:opacity-100">
                          <button onClick={() => openEdit(u)} title="Edit" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-brand-50 hover:text-brand-600"><Pencil className="h-4 w-4" /></button>
                          {!isSelf && (
                            <button onClick={() => onDelete(u)} title="Delete" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit user" : "New user"}
        description={editing ? "Update user details and access." : "Invite a new member to the console."}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="user-form" loading={saving}>{editing ? "Save changes" : "Create user"}</Button>
          </>
        }
      >
        <form id="user-form" onSubmit={onSubmit} className="space-y-4">
          <Field label="Full name" required error={errors.name}>
            <Input value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} placeholder="Jordan Rivera" invalid={Boolean(errors.name)} />
          </Field>
          <Field label="Email" required error={errors.email}>
            <Input type="email" value={form.email} onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))} placeholder="jordan@company.com" invalid={Boolean(errors.email)} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Role">
              <Select value={form.role} onChange={(e) => setForm((s) => ({ ...s, role: e.target.value }))}>
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.active} onChange={(e) => setForm((s) => ({ ...s, active: e.target.value }))}>
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </Select>
            </Field>
          </div>
          <Field
            label={editing ? "New password" : "Password"}
            required={!editing}
            error={errors.password}
            help={editing ? "Leave blank to keep the current password." : "Minimum 6 characters."}
          >
            <Input type="password" value={form.password} onChange={(e) => setForm((s) => ({ ...s, password: e.target.value }))} placeholder="••••••••" invalid={Boolean(errors.password)} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
