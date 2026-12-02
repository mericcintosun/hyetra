// Typed view of the seed markets. The records live in seed.json so that the plain
// Node seed script (scripts/seed.mjs) reads exactly the same data as the app.
import type { MarketStatus, RainMarket } from "@/lib/types";
import raw from "./seed.json";

type RawMarket = Omit<RainMarket, "status"> & { status: string };

const STATUSES: readonly MarketStatus[] = ["open", "resolved-yes", "resolved-no"];

function toStatus(s: string): MarketStatus {
  return (STATUSES as readonly string[]).includes(s) ? (s as MarketStatus) : "open";
}

export const seedMarkets: RainMarket[] = (raw as unknown as RawMarket[]).map((m) => ({ ...m, status: toStatus(m.status) }));
