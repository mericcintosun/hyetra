import { NextResponse } from "next/server";
import { adapterNote, getAdapter } from "@/lib/adapter";
import { ok } from "@/lib/api";
import { errorFrom } from "@/lib/http";
import type { ApiSuccess, RainMarket } from "@/lib/types";

export async function GET() {
  const adapter = getAdapter();
  try {
    const markets = await adapter.listMarkets();
    return NextResponse.json<ApiSuccess<RainMarket[]>>(ok(markets, adapter.mode, adapterNote()));
  } catch (e) {
    return errorFrom(e, "The market list could not be read.");
  }
}
