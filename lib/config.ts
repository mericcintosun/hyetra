// The only module that reads process.env. Server code imports from here.
// Client components must not import this file: it holds the demo signer secret.
// Browser-safe constants (seed price clamps) live in lib/market-math.ts and are
// re-exported here so server code has one place to look.
export { SEED_PRICE_MAX, SEED_PRICE_MIN } from "@/lib/market-math";

const env = (name: string): string | undefined => {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
};

/** pm-AMM program id from the PREDICT hackathon kit (same id on devnet and mainnet). */
export const KIT_PMAMM_PROGRAM_ID = "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y";
/** mUSDC test mint used by the pm-AMM devnet deployment (6 decimals). */
export const KIT_MUSDC_MINT = "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ";
export const MUSDC_DECIMALS = 6;
export const PUBLIC_DEVNET_RPC = "https://api.devnet.solana.com";

export const PMAMM_PROGRAM_ID: string = env("NEXT_PUBLIC_PMAMM_PROGRAM_ID") ?? KIT_PMAMM_PROGRAM_ID;
export const MUSDC_MINT: string = KIT_MUSDC_MINT;
/** Hyetra settlement registry (contracts/), unset until it is deployed. */
export const REGISTRY_PROGRAM_ID: string | undefined = env("NEXT_PUBLIC_PROGRAM_ID");

/** Server-only RPC. Holds an API key, so it never gets a NEXT_PUBLIC_ name. */
export const SERVER_RPC_URL: string = env("HELIUS_RPC_URL") ?? PUBLIC_DEVNET_RPC;
export const RPC_LABEL: "Helius devnet" | "public devnet" = env("HELIUS_RPC_URL") ? "Helius devnet" : "public devnet";
/** True when SERVER_RPC_URL is a Helius endpoint, so Helius-only methods (getPriorityFeeEstimate) may be called. */
export const HELIUS_ENABLED: boolean = Boolean(env("HELIUS_RPC_URL"));

export const PRIORITY_FEE_LEVELS = ["Min", "Low", "Medium", "High", "VeryHigh", "UnsafeMax"] as const;
export type PriorityFeeLevel = (typeof PRIORITY_FEE_LEVELS)[number];
/** Helius priority level for getPriorityFeeEstimate. Server only, optional, defaults to Medium. */
export const HELIUS_PRIORITY_FEE_LEVEL: PriorityFeeLevel =
  PRIORITY_FEE_LEVELS.find((l) => l === env("HELIUS_PRIORITY_FEE_LEVEL")) ?? "Medium";
/** How long one priority fee estimate is reused, so a rate-limited call cannot stall the demo. */
export const PRIORITY_FEE_CACHE_TTL_MS = 60_000;

/** JSON byte array of the devnet demo signer. Never logged, never sent to the client. */
export const DEMO_SIGNER_SECRET_KEY: string | undefined = env("DEMO_SIGNER_SECRET_KEY");
export const FAUCET_URL: string = env("FAUCET_URL") ?? "https://pm-amm-devnet.vercel.app/api/faucet";
export const EXPLORER_CLUSTER: string = env("EXPLORER_CLUSTER") ?? "devnet";

/** "real" asks for the pm-AMM adapter; anything else keeps the fake one. Read only by lib/adapter-select.ts. */
export const ADAPTER_MODE: "fake" | "real" = env("ADAPTER_MODE") === "real" ? "real" : "fake";

/** Public source repository, linked from the footer and SECURITY.md. */
export const SOURCE_URL = "https://github.com/mericcintosun/hyetra";

export const HTTP_TIMEOUT_MS = 8_000;
/** Exactly one retry for every outbound HTTP call this app makes on the server. */
export const HTTP_RETRIES = 1;
export const MARKET_LOG_PREFIX = "[core]";

/** Largest single buy the demo signer will place, in USDC. */
export const BUY_USDC_MAX = 2_000;
/** Largest loss a visitor can enter, in USDC. */
export const LOSS_USDC_MAX = 100_000;
/** Liquidity the demo signer puts into each new market, in USDC. */
export const MARKET_LIQUIDITY_USDC = 100;
/** Ask the faucet for mUSDC when the signer holds less than this. */
export const MIN_SIGNER_USDC = 500;
