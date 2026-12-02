import { NextResponse } from "next/server";
import { getAdapter } from "@/lib/adapter";
import { fail, ok } from "@/lib/api";
import type { AdapterResult, ApiResponse } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

// Step 5 of DEMO.md: buy YES cover. The id "draft" means a market with no address yet.
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const adapter = getAdapter();
  try {
    const body = (await req.json()) as { usdcIn?: number };
    const result = await adapter.buy(id === "draft" ? null : id, Number(body.usdcIn ?? 0));
    return NextResponse.json<ApiResponse<AdapterResult>>(ok(result, adapter.mode));
  } catch (e) {
    return NextResponse.json<ApiResponse<AdapterResult>>(fail("adapter_error", e instanceof Error ? e.message : "Buy failed"), { status: 500 });
  }
}
