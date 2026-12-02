// The adapter seam. Every page and API route reads markets and runs the market
// actions through getAdapter(), so the fake and the real pm-AMM paths share one
// interface and no page file changes between them.
//
// Verbs mirror the DEMO.md steps: open (step 5), buy (step 5), resolve (step 6,
// read from seed until the resolver script lands), claim (step 7, real on devnet for a
// resolved market address, labelled simulated fallback otherwise).
// The real adapter lives in lib/adapter-real.ts and is imported only by
// lib/adapter-select.ts; getAdapter() is re-exported from there.
import { getMarket, markets } from "@/lib/data";
import { buyYes, claimWinnings, openForecastSeededMarket } from "@/lib/pmamm";
import type { AdapterResult, BuyResult, OpenMarketInput, OpenMarketResult, RainMarket } from "@/lib/types";

export type AdapterMode = "fake" | "real";

export interface MarketAdapter {
  mode: AdapterMode;
  listMarkets(): Promise<RainMarket[]>;
  getMarket(id: string): Promise<RainMarket | null>;
  openMarket(input: OpenMarketInput): Promise<OpenMarketResult>;
  buy(marketId: string | null, usdcIn: number): Promise<BuyResult>;
  claim(marketId: string | null): Promise<AdapterResult>;
  /** Public address of the signer that runs the actions, null when nothing signs (fake mode). Never the key. */
  signerAddress(): Promise<string | null>;
}

/** Seed data plus the three mocked actions in lib/pmamm.ts. Every result says simulated, source "sample". */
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
  async signerAddress() {
    return null;
  },
};

export { adapterNote, getAdapter } from "@/lib/adapter-select";
