import { NextResponse } from "next/server";
import { adapterNote, getAdapter } from "@/lib/adapter";
import { ok } from "@/lib/api";
import { fail } from "@/lib/errors";
import { errorFrom, errorJson, readBody } from "@/lib/http";
import { withIdempotency } from "@/lib/idempotency";
import { ClaimSchema, issueHint, MarketIdSchema } from "@/lib/schemas";
import type { AdapterResult, ApiSuccess } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const maxDuration = 30;

// Step 7 of DEMO.md: claim the winning side. Real on devnet when the id is a resolved
// market address and the SDK exposes claimWinnings; otherwise the adapter falls back to
// a labelled simulated claim (lib/adapter-real.ts, realAdapter.claim).
export async function POST(req: Request, { params }: Ctx) {
  const read = await readBody(req);
  if (!read.ok) return read.res;
  const parsed = ClaimSchema.safeParse(read.body);
  if (!parsed.success) return errorJson(fail("invalid_input", issueHint(parsed.error)));
  const { id } = await params;
  const idParsed = MarketIdSchema.safeParse(id);
  if (!idParsed.success) return errorJson(fail("invalid_input", issueHint(idParsed.error)));

  const adapter = getAdapter();
  const { idempotencyKey } = parsed.data;
  const marketId = idParsed.data === "draft" ? null : idParsed.data;
  try {
    const result = await withIdempotency(`claim:${idParsed.data}`, idempotencyKey, () => adapter.claim(marketId));
    return NextResponse.json<ApiSuccess<AdapterResult>>(ok(result, adapter.mode, adapterNote()));
  } catch (e) {
    return errorFrom(e, "The claim failed. Try again in a moment.");
  }
}
