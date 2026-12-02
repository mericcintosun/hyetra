import { NextResponse } from "next/server";
import { adapterNote, getAdapter } from "@/lib/adapter";
import { ok } from "@/lib/api";
import { fail } from "@/lib/errors";
import { DEFAULT_L0 } from "@/lib/flow";
import { fetchForecastSeed } from "@/lib/forecast-seed";
import { errorFrom, errorJson, readBody } from "@/lib/http";
import { issueHint, OpenMarketSchema } from "@/lib/schemas";
import type { ApiSuccess, OpenMarketResult } from "@/lib/types";

export const maxDuration = 30;

// Step 5 of DEMO.md: count the ensemble on the server, then open a market at that share.
// Fake mode returns a simulated result; real mode opens a pm-AMM market on devnet.
export async function POST(req: Request) {
  const read = await readBody(req);
  if (!read.ok) return read.res;
  const parsed = OpenMarketSchema.safeParse(read.body);
  if (!parsed.success) return errorJson(fail("invalid_input", issueHint(parsed.error)));

  const adapter = getAdapter();
  try {
    const { lat, lon, date, thresholdMm } = parsed.data;
    const seed = await fetchForecastSeed(lat, lon, date, thresholdMm);
    const result = await adapter.openMarket({ ...parsed.data, seed, L0: DEFAULT_L0 });
    return NextResponse.json<ApiSuccess<OpenMarketResult>>(ok(result, adapter.mode, adapterNote()));
  } catch (e) {
    return errorFrom(e, "Opening the market failed. Try again in a moment.");
  }
}
