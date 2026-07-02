"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, XCircle, Loader2 } from "lucide-react";
import { Button, Modal } from "./ui";
import { cn } from "@/lib/utils";

/* ============ Toasts ============ */
type ToastType = "success" | "error" | "info" | "loading";
interface Toast {
  id: string;
  type: ToastType;
  message: string;
}

type ToastFn = {
  (message: string, opts?: { type?: ToastType }): string;
  success: (message: string, id?: string) => string;
  error: (message: string, id?: string) => string;
  info: (message: string, id?: string) => string;
  loading: (message: string) => string;
  dismiss: (id: string) => void;
};

const ToastContext = createContext<ToastFn | null>(null);

const toastIcon: Record<ToastType, ReactNode> = {
  success: <CheckCircle2 className="h-5 w-5 text-emerald-500" />,
  error: <XCircle className="h-5 w-5 text-rose-500" />,
  info: <Info className="h-5 w-5 text-brand-500" />,
  loading: <Loader2 className="h-5 w-5 animate-spin text-brand-500" />,
};

function ToastViewport({ toasts, onClose }: { toasts: Toast[]; onClose: (id: string) => void }) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="animate-fade-in pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-lg shadow-slate-900/5"
        >
          <div className="mt-0.5 shrink-0">{toastIcon[t.type]}</div>
          <p className="flex-1 text-sm text-slate-700">{t.message}</p>
          <button
            onClick={() => onClose(t.id)}
            className="text-slate-300 hover:text-slate-500"
          >
            <XCircle className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}

function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const dismiss = useCallback((id: string) => {
    setToasts((cur) => cur.filter((t) => t.id !== id));
    if (timers.current[id]) {
      clearTimeout(timers.current[id]);
      delete timers.current[id];
    }
  }, []);

  const push = useCallback(
    (type: ToastType, message: string, replaceId?: string) => {
      const id = replaceId ?? Math.random().toString(36).slice(2);
      setToasts((cur) => {
        const next = replaceId ? cur.filter((t) => t.id !== replaceId) : cur;
        return [...next, { id, type, message }];
      });
      if (type !== "loading") {
        timers.current[id] = setTimeout(() => dismiss(id), 4200);
      }
      return id;
    },
    [dismiss],
  );

  const toast = ((message: string, opts?: { type?: ToastType }) =>
    push(opts?.type ?? "info", message)) as ToastFn;
  toast.success = (m, id) => push("success", m, id);
  toast.error = (m, id) => push("error", m, id);
  toast.info = (m, id) => push("info", m, id);
  toast.loading = (m) => push("loading", m);
  toast.dismiss = dismiss;

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <ToastViewport toasts={toasts} onClose={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within Providers");
  return ctx;
}

/* ============ Confirm ============ */
interface ConfirmOptions {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  tone?: "danger" | "primary";
}
type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((opts) => {
    setState(opts);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = useCallback((value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setState(null);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={Boolean(state)}
        onClose={() => close(false)}
        title={state?.title ?? ""}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => close(false)}>
              {state?.cancelText ?? "Cancel"}
            </Button>
            <Button
              variant={state?.tone === "danger" ? "danger" : "primary"}
              onClick={() => close(true)}
            >
              {state?.confirmText ?? "Confirm"}
            </Button>
          </>
        }
      >
        <div className="flex gap-3">
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
              state?.tone === "danger" ? "bg-rose-50 text-rose-500" : "bg-brand-50 text-brand-500",
            )}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <p className="text-sm text-slate-600">{state?.message}</p>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used within Providers");
  return ctx;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <ConfirmProvider>{children}</ConfirmProvider>
    </ToastProvider>
  );
}
