// The adapter seam. Every page and API route reads markets and runs the market
// actions through getAdapter(), so Phase 2 swaps the fake for the real pm-AMM and
// wallet calls without touching a page file.
//
// Verbs mirror the DEMO.md steps: open (step 5), buy (step 5), resolve (step 6,
// read from seed until the resolver script lands), claim (step 7).
import { getMarket, markets } from "@/lib/data";
import { buyYes, claimWinnings, openForecastSeededMarket } from "@/lib/pmamm";
import type { AdapterResult, OpenMarketInput, OpenMarketResult, RainMarket } from "@/lib/types";

export type AdapterMode = "fake" | "real";

export interface MarketAdapter {
  mode: AdapterMode;
  listMarkets(): Promise<RainMarket[]>;
  getMarket(id: string): Promise<RainMarket | null>;
  openMarket(input: OpenMarketInput): Promise<OpenMarketResult>;
  buy(marketId: string | null, usdcIn: number): Promise<AdapterResult>;
  claim(marketId: string | null): Promise<AdapterResult>;
}

/** Seed data plus the three mocked actions in lib/pmamm.ts. Every result says simulated. */
export const fakeAdapter: MarketAdapter = {
  mode: "fake",
  async listMarkets() {
    return markets;
  },
  async getMarket(id) {
    return getMarket(id) ?? null;
  },
  openMarket(input) {
    return openForecastSeededMarket(input);
  },
  buy(marketId, usdcIn) {
    return buyYes(marketId, usdcIn);
  },
  claim(marketId) {
    return claimWinnings(marketId);
  },
};

const notYet = (): never => {
  throw new Error("real adapter lands in Phase 2");
};

/** Placeholder for the pm-AMM SDK, wallet and Helius path. Filled in Phase 2. */
export const realAdapter: MarketAdapter = {
  mode: "real",
  async listMarkets() {
    return notYet();
  },
  async getMarket() {
    return notYet();
  },
  async openMarket() {
    return notYet();
  },
  async buy() {
    return notYet();
  },
  async claim() {
    return notYet();
  },
};

/** ADAPTER_MODE=real switches to the real adapter; anything else stays fake. */
export function getAdapter(): MarketAdapter {
  return process.env.ADAPTER_MODE === "real" ? realAdapter : fakeAdapter;
}
