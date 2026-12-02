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
