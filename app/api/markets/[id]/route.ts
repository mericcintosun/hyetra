import { NextResponse } from "next/server";
import { getAdapter } from "@/lib/adapter";
import { fail, ok } from "@/lib/api";
import type { ApiResponse, RainMarket } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const adapter = getAdapter();
  try {
    const market = await adapter.getMarket(id);
    if (!market) {
      return NextResponse.json<ApiResponse<RainMarket>>(fail("not_found", `No market with id ${id}`), { status: 404 });
    }
    return NextResponse.json<ApiResponse<RainMarket>>(ok(market, adapter.mode));
  } catch (e) {
    return NextResponse.json<ApiResponse<RainMarket>>(fail("adapter_error", e instanceof Error ? e.message : "Read failed"), { status: 500 });
  }
}
