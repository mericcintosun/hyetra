// Small helpers for the app/api route handlers and their client callers.
import type { ApiResponse } from "@/lib/types";

export function ok<T>(data: T, mode: "fake" | "real"): ApiResponse<T> {
  return { ok: true, data, mode };
}

export function fail(code: string, message: string): ApiResponse<never> {
  return { ok: false, error: { code, message } };
}

/** Client side POST to an app/api route. Throws with the envelope message on failure. */
export async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as ApiResponse<T>;
  if (!json.ok) throw new Error(json.error.message);
  return json.data;
}
