import { NextResponse } from "next/server";
import { adapterNote, getAdapter } from "@/lib/adapter";
import { ok } from "@/lib/api";
import { fail } from "@/lib/errors";
import { errorFrom, errorJson, readBody } from "@/lib/http";
import { withIdempotency } from "@/lib/idempotency";
import { BuyResultSchema, BuySchema, issueHint, MarketIdSchema } from "@/lib/schemas";
import type { ApiSuccess, BuyResult } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const maxDuration = 30;

// Step 5 of DEMO.md: buy YES cover. The id "draft" means a market with no address yet (fake mode).
// The idempotencyKey keeps a retry of the same attempt to one swap (per server instance).
export async function POST(req: Request, { params }: Ctx) {
  const read = await readBody(req);
  if (!read.ok) return read.res;
  const parsed = BuySchema.safeParse(read.body);
  if (!parsed.success) return errorJson(fail("invalid_input", issueHint(parsed.error)));
  const { id } = await params;
  const idParsed = MarketIdSchema.safeParse(id);
  if (!idParsed.success) return errorJson(fail("invalid_input", issueHint(idParsed.error)));

  const adapter = getAdapter();
  const { idempotencyKey, usdcIn } = parsed.data;
  const marketId = idParsed.data === "draft" ? null : idParsed.data;
  try {
    const result = await withIdempotency(`buy:${idParsed.data}`, idempotencyKey, () => adapter.buy(marketId, usdcIn));
    // The buy result, including the Helius priority fee and the RPC label, is checked before it leaves the server.
    const checked = BuyResultSchema.safeParse(result);
    if (!checked.success) return errorJson(fail("parse_failure", "The buy finished but its result could not be read. Check the explorer before retrying."));
    return NextResponse.json<ApiSuccess<BuyResult>>(ok<BuyResult>(checked.data, adapter.mode, adapterNote()));
  } catch (e) {
    return errorFrom(e, "The buy failed. Try again in a moment.");
  }
}
