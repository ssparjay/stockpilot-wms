"use client";

import { useEffect } from "react";
import { AlertOctagon, RotateCcw, Home } from "lucide-react";
import { Button, Card } from "@/components/ui";

/**
 * Error boundary for the authenticated app section. Catches unexpected render
 * errors inside the AppShell and offers recovery without a full reload.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app error]", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="max-w-md p-8 text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
          <AlertOctagon className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900">
          Something went wrong
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          An unexpected error occurred while rendering this page. You can try
          again — your data is safe.
        </p>
        {error?.digest && (
          <p className="mt-3 inline-block rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-400">
            ref: {error.digest}
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-2">
          <Button onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            Try again
          </Button>
          <Button variant="secondary" onClick={() => (window.location.href = "/")}>
            <Home className="h-4 w-4" />
            Go to dashboard
          </Button>
        </div>
      </Card>
    </div>
  );
}
