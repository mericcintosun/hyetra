// Picks the market adapter. The only module that looks at ADAPTER_MODE (through
// lib/config.ts) and the only importer of lib/adapter-real.ts. Pages and routes
// call getAdapter() from "@/lib/adapter", which re-exports it from here.
//
// lib/adapter-real.ts pulls @solana/web3.js, spl-token, Anchor and the pm-AMM SDK.
// It is loaded with a dynamic import, and only in real mode, so the root layout and
// every page render in fake mode without loading those packages at all. A static
// import put them on the module graph of every server-rendered route, where a load
// failure inside the serverless function answered 500 before any error boundary.
import { fakeAdapter, type MarketAdapter } from "@/lib/adapter";
import { ADAPTER_MODE, DEMO_SIGNER_SECRET_KEY } from "@/lib/config";

let realPromise: Promise<MarketAdapter> | null = null;

function loadReal(): Promise<MarketAdapter> {
  if (!realPromise) {
    realPromise = import("@/lib/adapter-real")
      .then((m) => m.realAdapter)
      .catch((e: unknown) => {
        realPromise = null;
        throw e;
      });
  }
  return realPromise;
}

/** Real mode behind the same interface; every verb loads lib/adapter-real.ts on first use. */
const lazyRealAdapter: MarketAdapter = {
  mode: "real",
  // Reads: the real list is the seed records plus the markets this instance opened, so
  // when the real module cannot load, the seed records are the honest answer.
  async listMarkets() {
    try {
      return await (await loadReal()).listMarkets();
    } catch (e) {
      console.warn("[core] real_adapter_load_failed", e instanceof Error ? e.message : "unknown");
      return fakeAdapter.listMarkets();
    }
  },
  async getMarket(id) {
    try {
      return await (await loadReal()).getMarket(id);
    } catch (e) {
      console.warn("[core] real_adapter_load_failed", e instanceof Error ? e.message : "unknown");
      return fakeAdapter.getMarket(id);
    }
  },
  async openMarket(input) {
    return (await loadReal()).openMarket(input);
  },
  async buy(marketId, usdcIn) {
    return (await loadReal()).buy(marketId, usdcIn);
  },
  async claim(marketId) {
    return (await loadReal()).claim(marketId);
  },
  async signerAddress() {
    try {
      return await (await loadReal()).signerAddress();
    } catch {
      return null;
    }
  },
};

/** Defaults to fake. ADAPTER_MODE=real without a demo signer also falls back to fake. */
export function getAdapter(): MarketAdapter {
  if (ADAPTER_MODE === "real" && DEMO_SIGNER_SECRET_KEY) return lazyRealAdapter;
  return fakeAdapter;
}

/** A plain sentence when the app asked for real mode but could not use it; null otherwise. */
export function adapterNote(): string | null {
  if (ADAPTER_MODE === "real" && !DEMO_SIGNER_SECRET_KEY) {
    return "ADAPTER_MODE is real but DEMO_SIGNER_SECRET_KEY is not set, so this deployment shows sample data.";
  }
  return null;
}
