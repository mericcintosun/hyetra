import { NextResponse } from "next/server";
import { getAdapter } from "@/lib/adapter";
import { fail, ok } from "@/lib/api";
import type { AdapterResult, ApiResponse } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

// Step 7 of DEMO.md: claim the winning side. The id "draft" means a market with no address yet.
export async function POST(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const adapter = getAdapter();
  try {
    const result = await adapter.claim(id === "draft" ? null : id);
    return NextResponse.json<ApiResponse<AdapterResult>>(ok(result, adapter.mode));
  } catch (e) {
    return NextResponse.json<ApiResponse<AdapterResult>>(fail("adapter_error", e instanceof Error ? e.message : "Claim failed"), { status: 500 });
  }
}
