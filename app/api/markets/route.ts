import { NextResponse } from "next/server";
import { getAdapter } from "@/lib/adapter";
import { fail, ok } from "@/lib/api";
import type { ApiResponse, RainMarket } from "@/lib/types";

export async function GET() {
  const adapter = getAdapter();
  try {
    const markets = await adapter.listMarkets();
    return NextResponse.json<ApiResponse<RainMarket[]>>(ok(markets, adapter.mode));
  } catch (e) {
    return NextResponse.json<ApiResponse<RainMarket[]>>(fail("adapter_error", e instanceof Error ? e.message : "List failed"), { status: 500 });
  }
}
