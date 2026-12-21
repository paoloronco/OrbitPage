import { useEffect, useState } from "react";
import type { NewsletterRequest } from "./newsletter-workspace";

type Page<T> = { rows: T[]; total: number; page: number };

// The dashboard already contains the first page. A refreshed dashboard
// invalidates in-flight queries, including after a row has been removed.
export function useNewsletterPage<T>(
  request: NewsletterRequest,
  endpoint: string,
  initial: T[] | undefined,
  query: object | null,
  debounce = 0,
) {
  const body = query && JSON.stringify(query);
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{
    initial: T[]; body: string; attempt: number; data?: Page<T>; error?: string;
  }>();
  useEffect(() => {
    if (!initial || !body) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const data = await request<Page<T>>(endpoint, { method: "POST", body, signal });
        if (!signal.aborted) setResult({ initial, body, attempt, data });
      } catch (error) {
        if (!signal.aborted) setResult({ initial, body, attempt, error: String(error) });
      }
    }, debounce);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [request, endpoint, initial, body, debounce, attempt]);
  const current = body && result?.body === body && result.initial === initial && result.attempt === attempt
    ? result : undefined;
  return {
    data: current?.data,
    pending: Boolean(body && !current),
    error: current?.error,
    retry: () => retry(previous => previous + 1),
  };
}
