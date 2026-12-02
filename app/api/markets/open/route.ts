import { NextResponse } from "next/server";
import { getAdapter } from "@/lib/adapter";
import { fail, ok } from "@/lib/api";
import type { ApiResponse, OpenMarketInput, OpenMarketResult } from "@/lib/types";

// Step 5 of DEMO.md: open a forecast seeded market. Input validation lands in Phase 2.
export async function POST(req: Request) {
  const adapter = getAdapter();
  try {
    const input = (await req.json()) as OpenMarketInput;
    const result = await adapter.openMarket(input);
    return NextResponse.json<ApiResponse<OpenMarketResult>>(ok(result, adapter.mode));
  } catch (e) {
    return NextResponse.json<ApiResponse<OpenMarketResult>>(fail("adapter_error", e instanceof Error ? e.message : "Open failed"), { status: 500 });
  }
}
