"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  Boxes,
  Package,
  Tags,
  Truck,
  Users2,
  Warehouse as WarehouseIcon,
  MapPin,
  UserCog,
  LogOut,
  Menu,
  X,
  ScanLine,
  ChevronDown,
} from "lucide-react";
import { cn, initials } from "@/lib/utils";
import { useToast } from "./feedback";

type User = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "staff";
  avatarColor: string;
};

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
}
interface NavGroup {
  label: string;
  items: NavItem[];
}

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

function buildNav(role: "admin" | "staff"): NavGroup[] {
  const groups: NavGroup[] = [
    {
      label: "Overview",
      items: [
        { href: "/", label: "Dashboard", icon: <LayoutDashboard className="h-4.5 w-4.5" /> },
      ],
    },
    {
      label: "Operations",
      items: [
        { href: "/inbound", label: "Inbound Scan", icon: <ArrowDownToLine className="h-4.5 w-4.5" /> },
        { href: "/outbound", label: "Outbound Scan", icon: <ArrowUpFromLine className="h-4.5 w-4.5" /> },
        { href: "/movements", label: "Movements", icon: <ArrowLeftRight className="h-4.5 w-4.5" /> },
        { href: "/inventory", label: "Inventory", icon: <Boxes className="h-4.5 w-4.5" /> },
      ],
    },
    {
      label: "Master Data",
      items: [
        { href: "/products", label: "Products", icon: <Package className="h-4.5 w-4.5" /> },
        { href: "/categories", label: "Categories", icon: <Tags className="h-4.5 w-4.5" /> },
        { href: "/suppliers", label: "Suppliers", icon: <Truck className="h-4.5 w-4.5" /> },
        { href: "/customers", label: "Customers", icon: <Users2 className="h-4.5 w-4.5" /> },
        { href: "/warehouses", label: "Warehouses", icon: <WarehouseIcon className="h-4.5 w-4.5" /> },
        { href: "/locations", label: "Locations", icon: <MapPin className="h-4.5 w-4.5" /> },
      ],
    },
  ];
  if (role === "admin") {
    groups.push({
      label: "Administration",
      items: [
        { href: "/users", label: "Users", icon: <UserCog className="h-4.5 w-4.5" /> },
        { href: "/dev", label: "Developer Sandbox", icon: <Boxes className="h-4.5 w-4.5" /> },
      ],
    });
  }
  return groups;
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export function AppShell({ user, children }: { user: User; children: ReactNode }) {
  const pathname = usePathname();
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const groups = buildNav(user.role);

  const activeItem = groups
    .flatMap((g) => g.items)
    .find((i) => isActive(pathname, i.href));
  const pageTitle = activeItem?.label ?? "Dashboard";

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast.success("Signed out");
      // Hard navigation so the cleared session cookie is fully committed before
      // the next request loads.
      window.location.assign("/login");
    } catch {
      toast.error("Could not sign out");
      setLoggingOut(false);
    }
  }

  const SidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/40">
          <ScanLine className="h-5 w-5" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold text-slate-900">StockPilot</p>
          <p className="text-[11px] text-slate-400">Warehouse WMS</p>
        </div>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-brand-50 text-brand-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                    )}
                  >
                    <span className={cn(active ? "text-brand-600" : "text-slate-400 group-hover:text-slate-600")}>
                      {item.icon}
                    </span>
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-100 p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <div className={cn("flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold text-white", avatarBg[user.avatarColor] ?? avatarBg.indigo)}>
            {initials(user.name)}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium text-slate-800">{user.name}</p>
            <p className="truncate text-xs capitalize text-slate-400">{user.role}</p>
          </div>
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            title="Sign out"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block">
        {SidebarContent}
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-overlay-in" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-xl animate-fade-in">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/80 px-4 backdrop-blur-md sm:px-6">
          <button
            onClick={() => setMobileOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="text-base font-semibold text-slate-900 sm:text-lg">{pageTitle}</h1>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Live
            </div>
            <div className="relative">
              <button
                onClick={() => setUserMenu((v) => !v)}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-100"
              >
                <div className={cn("flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white", avatarBg[user.avatarColor] ?? avatarBg.indigo)}>
                  {initials(user.name)}
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>
              {userMenu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setUserMenu(false)} />
                  <div className="absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg animate-scale-in">
                    <div className="border-b border-slate-100 px-4 py-2.5">
                      <p className="text-sm font-medium text-slate-800">{user.name}</p>
                      <p className="truncate text-xs text-slate-400">{user.email}</p>
                    </div>
                    <button
                      onClick={() => {
                        setUserMenu(false);
                        handleLogout();
                      }}
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
