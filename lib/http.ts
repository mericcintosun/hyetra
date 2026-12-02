// Server helpers for the app/api route handlers: read a JSON body and send the
// { error, hint } shape with the matching HTTP status.
import { NextResponse } from "next/server";
import { fail, statusFor, toApiError, type ApiError } from "@/lib/errors";

export function errorJson(err: ApiError): NextResponse<ApiError> {
  return NextResponse.json<ApiError>(err, { status: statusFor(err.error) });
}

/** Maps a thrown value to { error, hint }. Provider messages and stacks never pass through. */
export function errorFrom(e: unknown, fallbackHint: string): NextResponse<ApiError> {
  return errorJson(toApiError(e, fallbackHint));
}

/** Reads the request body as JSON. An empty body reads as {}. */
export async function readBody(req: Request): Promise<{ ok: true; body: unknown } | { ok: false; res: NextResponse<ApiError> }> {
  const text = await req.text().catch(() => null);
  if (text === null) return { ok: false, res: errorJson(fail("invalid_input", "The request body could not be read.")) };
  if (text.trim() === "") return { ok: true, body: {} };
  try {
    return { ok: true, body: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, res: errorJson(fail("invalid_input", "The request body must be JSON.")) };
  }
}
