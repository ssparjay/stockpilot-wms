"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

/**
 * Root-level error boundary. Replaces the root layout when it fails, so it must
 * render its own <html>/<body>.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[global error]", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          background: "#f6f7fb",
        }}
      >
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
        >
          <div
            style={{
              maxWidth: 420,
              background: "#fff",
              borderRadius: 16,
              boxShadow: "0 24px 60px rgba(16,24,40,0.12)",
              padding: 32,
              textAlign: "center",
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                margin: "0 auto 20px",
                borderRadius: 16,
                background: "#fff1f2",
                color: "#f43f5e",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AlertTriangle size={28} />
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 600, color: "#0f172a", margin: 0 }}>
              Application error
            </h1>
            <p style={{ marginTop: 8, fontSize: 14, color: "#64748b" }}>
              A critical error occurred. Please reload the application to
              continue.
            </p>
            {error?.digest && (
              <p
                style={{
                  marginTop: 12,
                  display: "inline-block",
                  background: "#f1f5f9",
                  padding: "4px 8px",
                  borderRadius: 6,
                  fontFamily: "monospace",
                  fontSize: 11,
                  color: "#94a3b8",
                }}
              >
                ref: {error.digest}
              </p>
            )}
            <div style={{ marginTop: 24 }}>
              <button
                onClick={reset}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  height: 40,
                  padding: "0 16px",
                  borderRadius: 10,
                  border: "none",
                  background: "#2546ea",
                  color: "#fff",
                  fontSize: 14,
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                <RotateCcw size={16} />
                Reload application
              </button>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
