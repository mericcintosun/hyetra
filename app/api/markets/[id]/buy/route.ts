import { NextResponse } from "next/server";
import { adapterNote, getAdapter } from "@/lib/adapter";
import { ok } from "@/lib/api";
import { fail } from "@/lib/errors";
import { errorFrom, errorJson, readBody } from "@/lib/http";
import { BuySchema, issueHint, MarketIdSchema } from "@/lib/schemas";
import type { AdapterResult, ApiSuccess } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const maxDuration = 30;

// Step 5 of DEMO.md: buy YES cover. The id "draft" means a market with no address yet (fake mode).
export async function POST(req: Request, { params }: Ctx) {
  const read = await readBody(req);
  if (!read.ok) return read.res;
  const parsed = BuySchema.safeParse(read.body);
  if (!parsed.success) return errorJson(fail("invalid_input", issueHint(parsed.error)));
  const { id } = await params;
  const idParsed = MarketIdSchema.safeParse(id);
  if (!idParsed.success) return errorJson(fail("invalid_input", issueHint(idParsed.error)));

  const adapter = getAdapter();
  try {
    const result = await adapter.buy(idParsed.data === "draft" ? null : idParsed.data, parsed.data.usdcIn);
    return NextResponse.json<ApiSuccess<AdapterResult>>(ok(result, adapter.mode, adapterNote()));
  } catch (e) {
    return errorFrom(e, "The buy failed. Try again in a moment.");
  }
}
