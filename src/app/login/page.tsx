"use client";

import { Suspense, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  ScanLine,
  ArrowRight,
  ShieldCheck,
  Boxes,
  ArrowDownToLine,
  AlertCircle,
} from "lucide-react";
import { Button, Input, Field, Spinner } from "@/components/ui";

const DEMO = [
  {
    label: "Administrator",
    email: "admin@wms.dev",
    password: "password123",
    role: "Full access · manage users & masterfile",
  },
  {
    label: "Warehouse Staff",
    email: "staff@wms.dev",
    password: "password123",
    role: "Scan inbound / outbound stock",
  },
];

const ERROR_MESSAGES: Record<string, string> = {
  invalid: "Invalid email or password. Please try again.",
  unavailable: "Sign-in is temporarily unavailable. Please try again.",
};

function LoginPageInner() {
  const params = useSearchParams();
  const next = params.get("next") || "/";
  const errorCode = params.get("error");
  // After a failed attempt, prefill the email but clear the password.
  const prefillEmail = params.get("email") || "admin@wms.dev";
  const errorMsg = errorCode ? ERROR_MESSAGES[errorCode] ?? "Sign-in failed." : null;

  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState(errorCode ? "" : "password123");
  const [loading, setLoading] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Native form submit: browser POSTs to /api/auth/login, which sets the
  // session cookie and returns a 303 redirect. No client-side fetch, no JS
  // redirect, no cookie-timing race — fully reliable in any environment.
  function handleSubmit(e: FormEvent) {
    setLoading(true);
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-brand-950 lg:block">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950" />
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="relative flex h-full flex-col p-12 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <ScanLine className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold">StockPilot</span>
          </div>

          <div className="my-auto max-w-md">
            <h1 className="text-4xl font-semibold leading-tight tracking-tight">
              Run your warehouse with precision.
            </h1>
            <p className="mt-4 text-base text-white/70">
              Scan inbound and outbound stock in seconds, keep a spotless
              masterfile, and monitor every unit across all your locations.
            </p>

            <div className="mt-10 space-y-3">
              {[
                {
                  icon: ArrowDownToLine,
                  title: "Barcode scanning",
                  desc: "Fast inbound & outbound capture",
                },
                {
                  icon: Boxes,
                  title: "Live inventory",
                  desc: "Real-time stock & low-stock alerts",
                },
                {
                  icon: ShieldCheck,
                  title: "Role-based access",
                  desc: "Admin & warehouse staff roles",
                },
              ].map((f) => (
                <div
                  key={f.title}
                  className="flex items-center gap-3 rounded-xl bg-white/5 p-3 ring-1 ring-white/10"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
                    <f.icon className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{f.title}</p>
                    <p className="text-xs text-white/60">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-white/40">
            © {new Date().getFullYear()} StockPilot WMS
          </p>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
                <ScanLine className="h-5 w-5" />
              </div>
              <span className="text-lg font-semibold text-slate-900">
                StockPilot
              </span>
            </div>
          </div>

          <h2 className="text-2xl font-semibold text-slate-900">Sign in</h2>
          <p className="mt-1 text-sm text-slate-500">
            Enter your credentials to access the warehouse console.
          </p>

          {/*
            NATIVE HTML FORM POST. The browser submits this directly to the API
            route, which sets the session cookie and returns a 303 redirect.
            This avoids all client-side fetch/redirect/cookie-timing issues.
          */}
          <form
            ref={formRef}
            action="/api/auth/login"
            method="POST"
            onSubmit={handleSubmit}
            className="mt-8 space-y-4"
          >
            <input type="hidden" name="next" value={next} />

            <Field label="Email" htmlFor="email" required>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
              />
            </Field>
            <Field label="Password" htmlFor="password" required>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </Field>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600 ring-1 ring-inset ring-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {errorMsg}
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              size="lg"
              loading={loading}
            >
              {loading ? null : <ArrowRight className="h-4 w-4" />}
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <div className="mt-8">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Demo accounts — one click to sign in
            </p>
            <div className="space-y-2">
              {DEMO.map((d) => (
                <form key={d.email} method="POST" action="/api/auth/login">
                  <input type="hidden" name="email" value={d.email} />
                  <input type="hidden" name="password" value={d.password} />
                  <input type="hidden" name="next" value={next} />
                  <button
                    type="submit"
                    className="group flex w-full cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left transition-colors hover:border-brand-300 hover:bg-brand-50/40"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-800">
                        {d.label}
                      </p>
                      <p className="text-xs text-slate-400">
                        {d.email} · {d.role}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-brand-600 opacity-0 transition-opacity group-hover:opacity-100">
                      Sign in →
                    </span>
                  </button>
                </form>
              ))}
            </div>
            <p className="mt-3 text-center text-xs text-slate-400">
              Password for all demo accounts:{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">
                password123
              </code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageInner />
    </Suspense>
  );
}
