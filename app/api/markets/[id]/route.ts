import { NextResponse } from "next/server";
import { adapterNote, getAdapter } from "@/lib/adapter";
import { ok } from "@/lib/api";
import { fail } from "@/lib/errors";
import { errorFrom, errorJson } from "@/lib/http";
import { issueHint, MarketIdSchema } from "@/lib/schemas";
import type { ApiSuccess, RainMarket } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const idParsed = MarketIdSchema.safeParse(id);
  if (!idParsed.success) return errorJson(fail("invalid_input", issueHint(idParsed.error)));
  const adapter = getAdapter();
  try {
    const market = await adapter.getMarket(idParsed.data);
    if (!market) {
      return NextResponse.json(fail("invalid_input", "No market with that id."), { status: 404 });
    }
    return NextResponse.json<ApiSuccess<RainMarket>>(ok(market, adapter.mode, adapterNote()));
  } catch (e) {
    return errorFrom(e, "The market could not be read.");
  }
}
