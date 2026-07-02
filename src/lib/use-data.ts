"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface State<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

export function useFetch<T>(url: string | null, opts?: { deps?: unknown[] }) {
  const [state, setState] = useState<State<T>>({ data: null, loading: true, error: null });
  const reqId = useRef(0);
  const deps = opts?.deps ?? [];

  const reload = useCallback(() => {
    if (!url) {
      setState({ data: null, loading: false, error: null });
      return;
    }
    const id = ++reqId.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" })
      .then(async (res) => {
        // Session expired → bounce to the login page (only for full page loads).
        if (res.status === 401 && typeof window !== "undefined") {
          const l = window.location;
          const next = encodeURIComponent(l.pathname + l.search);
          l.assign(`/login?next=${next}`);
          return;
        }
        // Robust parsing: never throw on empty / non-JSON (HTML) bodies.
        const payload = safeParseJson(await res.text());
        if (!res.ok) {
          const obj = (payload ?? {}) as Record<string, unknown>;
          throw new Error(
            (obj.error as string) || `Request failed (${res.status})`,
          );
        }
        if (id === reqId.current)
          setState({ data: payload as T, loading: false, error: null });
      })
      .catch((err) => {
        if (id === reqId.current)
          setState({
            data: null,
            loading: false,
            error: err.message || "Something went wrong",
          });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload, ...deps]);

  return { ...state, reload, setData: (data: T | null) => setState((s) => ({ ...s, data })) };
}

/** Safely parse a response body as JSON. Never throws — returns null when the
 *  body is empty, HTML, or otherwise invalid JSON. */
export function safeParseJson<T = unknown>(text: string): T | null {
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    // Likely an HTML document (login redirect / error page) — not JSON.
    return null;
  }
}

export async function apiFetch<T = unknown>(
  url: string,
  options?: RequestInit,
): Promise<{ ok: boolean; status: number; data: T | null; error: string | null; fields?: Record<string, string> }> {
  try {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      ...options,
    });
    const text = await res.text();
    const json = (safeParseJson<{ error?: string; fields?: Record<string, string> }>(text) ?? {}) as {
      error?: string;
      fields?: Record<string, string>;
    };
    if (!res.ok) {
      const error =
        json.error ||
        (res.status === 401
          ? "Your session has expired. Please sign in again."
          : `Request failed (${res.status})`);
      return { ok: false, status: res.status, data: null, error, fields: json.fields };
    }
    return { ok: true, status: res.status, data: json as T, error: null };
  } catch (e) {
    return { ok: false, status: 0, data: null, error: (e as Error).message };
  }
}
