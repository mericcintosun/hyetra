// Small helpers for the app/api route handlers and their client callers.
// Browser-safe: imports only types and lib/errors.ts.
import { isErrorCode, type ApiError, type ErrorCode } from "@/lib/errors";
import type { ApiSuccess } from "@/lib/types";

export function ok<T>(data: T, mode: "fake" | "real", adapterNote: string | null = null): ApiSuccess<T> {
  return { ok: true, data, mode, adapterNote };
}

/** Thrown by postJson. Components switch on `code`, never on the hint text. */
export class ApiCallError extends Error {
  readonly code: ErrorCode;
  readonly hint: string;
  constructor(code: ErrorCode, hint: string) {
    super(hint);
    this.name = "ApiCallError";
    this.code = code;
    this.hint = hint;
  }
}

function isApiError(v: unknown): v is ApiError {
  return typeof v === "object" && v !== null && isErrorCode((v as { error?: unknown }).error) && typeof (v as { hint?: unknown }).hint === "string";
}

const KEY_PREFIX = "hyetra:idem";

function newKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Non secure contexts have no randomUUID; this still fits IdempotencyKeySchema.
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * The idempotency key for one attempt (`scope` plus the flow query or market id).
 * Generated once with crypto.randomUUID() and kept in sessionStorage, so a retry of
 * the same attempt sends the same key. Cleared by clearAttemptKey on success.
 */
export function attemptKey(scope: string, attempt: string): string {
  const name = `${KEY_PREFIX}:${scope}:${attempt}`;
  try {
    const have = window.sessionStorage.getItem(name);
    if (have) return have;
    const key = newKey();
    window.sessionStorage.setItem(name, key);
    return key;
  } catch {
    return newKey();
  }
}

export function clearAttemptKey(scope: string, attempt: string): void {
  try {
    window.sessionStorage.removeItem(`${KEY_PREFIX}:${scope}:${attempt}`);
  } catch {
    // Storage blocked: nothing was stored, nothing to clear.
  }
}

/** Client side POST to an app/api route. Returns the success envelope or throws ApiCallError. */
export async function postJson<T>(url: string, body: unknown): Promise<ApiSuccess<T>> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiCallError("upstream_error", "The Hyetra server could not be reached.");
  }
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new ApiCallError("parse_failure", "The Hyetra server sent a response that is not JSON.");
  }
  if (isApiError(json)) throw new ApiCallError(json.error, json.hint);
  if (!res.ok || typeof json !== "object" || json === null || (json as { ok?: unknown }).ok !== true) {
    throw new ApiCallError("upstream_error", `The Hyetra server answered with HTTP ${res.status}.`);
  }
  return json as ApiSuccess<T>;
}
