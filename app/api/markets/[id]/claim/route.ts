import { NextResponse } from "next/server";
import { adapterNote, getAdapter } from "@/lib/adapter";
import { ok } from "@/lib/api";
import { fail } from "@/lib/errors";
import { errorFrom, errorJson } from "@/lib/http";
import { issueHint, MarketIdSchema } from "@/lib/schemas";
import type { AdapterResult, ApiSuccess } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

// Step 7 of DEMO.md: claim the winning side. Simulated in both modes during Phase 2.
export async function POST(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const idParsed = MarketIdSchema.safeParse(id);
  if (!idParsed.success) return errorJson(fail("invalid_input", issueHint(idParsed.error)));
  const adapter = getAdapter();
  try {
    const result = await adapter.claim(idParsed.data === "draft" ? null : idParsed.data);
    return NextResponse.json<ApiSuccess<AdapterResult>>(ok(result, adapter.mode, adapterNote()));
  } catch (e) {
    return errorFrom(e, "The claim failed. Try again in a moment.");
  }
}
