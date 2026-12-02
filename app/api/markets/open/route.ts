import { NextResponse } from "next/server";
import { adapterNote, getAdapter } from "@/lib/adapter";
import { ok } from "@/lib/api";
import { fail } from "@/lib/errors";
import { DEFAULT_L0 } from "@/lib/flow";
import { fetchForecastSeed } from "@/lib/forecast-seed";
import { errorFrom, errorJson, readBody } from "@/lib/http";
import { withIdempotency } from "@/lib/idempotency";
import { issueHint, OpenMarketSchema } from "@/lib/schemas";
import type { ApiSuccess, OpenMarketResult } from "@/lib/types";

export const maxDuration = 30;

// Step 5 of DEMO.md: count the ensemble on the server, then open a market at that share.
// Fake mode returns a simulated result; real mode opens a pm-AMM market on devnet.
// The idempotencyKey makes a double click or a retry of the same attempt open one market
// (per server instance; see lib/idempotency.ts).
export async function POST(req: Request) {
  const read = await readBody(req);
  if (!read.ok) return read.res;
  const parsed = OpenMarketSchema.safeParse(read.body);
  if (!parsed.success) return errorJson(fail("invalid_input", issueHint(parsed.error)));

  const adapter = getAdapter();
  const { idempotencyKey, ...request } = parsed.data;
  try {
    const result = await withIdempotency("open", idempotencyKey, async () => {
      const seed = await fetchForecastSeed(request.lat, request.lon, request.date, request.thresholdMm);
      return adapter.openMarket({ ...request, seed, L0: DEFAULT_L0 });
    });
    return NextResponse.json<ApiSuccess<OpenMarketResult>>(ok(result, adapter.mode, adapterNote()));
  } catch (e) {
    return errorFrom(e, "Opening the market failed. Try again in a moment.");
  }
}
