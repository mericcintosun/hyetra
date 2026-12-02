// Picks the market adapter. The only module that looks at ADAPTER_MODE (through
// lib/config.ts) and the only importer of lib/adapter-real.ts. Pages and routes
// call getAdapter() from "@/lib/adapter", which re-exports it from here.
import { fakeAdapter, type MarketAdapter } from "@/lib/adapter";
import { realAdapter } from "@/lib/adapter-real";
import { ADAPTER_MODE, DEMO_SIGNER_SECRET_KEY } from "@/lib/config";

/** Defaults to fake. ADAPTER_MODE=real without a demo signer also falls back to fake. */
export function getAdapter(): MarketAdapter {
  if (ADAPTER_MODE === "real" && DEMO_SIGNER_SECRET_KEY) return realAdapter;
  return fakeAdapter;
}

/** A plain sentence when the app asked for real mode but could not use it; null otherwise. */
export function adapterNote(): string | null {
  if (ADAPTER_MODE === "real" && !DEMO_SIGNER_SECRET_KEY) {
    return "ADAPTER_MODE is real but DEMO_SIGNER_SECRET_KEY is not set, so this deployment shows sample data.";
  }
  return null;
}
