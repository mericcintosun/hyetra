// Error codes shared by the API routes, the server core and the client.
// Browser-safe: no env reads, no Node APIs.

export type ErrorCode = "invalid_input" | "upstream_timeout" | "upstream_error" | "parse_failure" | "not_configured";

export const ERROR_CODES: readonly ErrorCode[] = ["invalid_input", "upstream_timeout", "upstream_error", "parse_failure", "not_configured"];

/** The body of every failed API response. */
export interface ApiError {
  error: ErrorCode;
  hint: string;
}

export function fail(code: ErrorCode, hint: string): ApiError {
  return { error: code, hint };
}

export function isErrorCode(v: unknown): v is ErrorCode {
  return typeof v === "string" && (ERROR_CODES as readonly string[]).includes(v);
}

/** HTTP status that goes with each code. */
export function statusFor(code: ErrorCode): number {
  switch (code) {
    case "invalid_input":
      return 400;
    case "upstream_timeout":
      return 504;
    case "upstream_error":
      return 502;
    case "parse_failure":
      return 502;
    case "not_configured":
      return 503;
  }
}

/** Thrown inside the server core. The hint is written by us, never copied from a provider. */
export class CoreError extends Error {
  readonly code: ErrorCode;
  readonly hint: string;
  constructor(code: ErrorCode, hint: string) {
    super(`${code}: ${hint}`);
    this.name = "CoreError";
    this.code = code;
    this.hint = hint;
  }
}

/** Maps anything thrown to an ApiError. Unknown errors get a generic hint so no provider text leaks. */
export function toApiError(e: unknown, fallbackHint = "The request failed upstream. Try again in a moment."): ApiError {
  if (e instanceof CoreError) return fail(e.code, e.hint);
  return fail("upstream_error", fallbackHint);
}
