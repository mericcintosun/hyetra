// Shared types for Hyetra. Pages, components, the adapter seam and the API routes
// all import from here, so the shape of a market lives in exactly one place.
import type { ApiError } from "@/lib/errors";

export type MarketStatus = "open" | "resolved-yes" | "resolved-no";

export interface RainMarket {
  id: string;
  event: string;
  organizer: string;
  venue: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  /** Local event date, YYYY-MM-DD. */
  date: string;
  /** YES pays if the observed daily total at the grid cell exceeds this. */
  thresholdMm: number;
  /** Ensemble members in the opening snapshot (ECMWF IFS 0.25 has 51). */
  members: number;
  /** Members whose daily total exceeded the threshold at market open. */
  membersAbove: number;
  /** Ensemble probability at the latest refresh, 0..1. */
  modelNow: number;
  /** Current pm-AMM YES price, 0..1. */
  marketPrice: number;
  /** pm-AMM base liquidity; L_eff = L0 * sqrt(days to close). */
  liquidityL0: number;
  volumeUsdc: number;
  trades: number;
  /** What the organizer stands to lose if it rains. */
  organizerLossUsdc: number;
  status: MarketStatus;
  /** Observed daily total (mm), only on settled markets. */
  observedMm?: number;
  openedAt: string;
  marketAddress?: string;
}

/** A seed venue offered as a one tap shortcut on step 1 of the hedge flow. */
export interface VenueShortcut {
  label: string;
  venue: string;
  lat: number;
  lon: number;
}

/** Where a result came from: seed fixtures and mocks, or a real Solana devnet transaction. */
export type ResultSource = "sample" | "devnet";

/** How the opening price was set: a custom seed market, or a standard market pulled to the forecast by the first swap. */
export type SeedMode = "custom" | "swap-pulled";

/** The body of POST /api/markets/open, as validated by OpenMarketSchema in lib/schemas.ts. */
export interface OpenMarketRequest {
  placeName: string;
  lat: number;
  lon: number;
  /** Local event date, YYYY-MM-DD. */
  date: string;
  thresholdMm: number;
  lossUsdc: number;
}

/** The ensemble count the server made for the request, which sets the opening price. */
export interface ForecastSeed {
  members: number;
  above: number;
  /** Raw share above the threshold, 0..1. */
  share: number;
  /** The share clamped to the seed price range. */
  seedPrice: number;
  model: string;
  url: string;
}

/** What an adapter receives: the validated request plus the server side forecast count. */
export interface OpenMarketInput extends OpenMarketRequest {
  seed: ForecastSeed;
  L0: number;
}

export interface AdapterResult {
  /** True while the action runs through a mock instead of a real transaction. */
  simulated: boolean;
  source: ResultSource;
  signature: string | null;
  /** Explorer link for the signature, null when nothing was sent. */
  explorerUrl: string | null;
  note: string;
  /** Claim only: the signer's mUSDC balance before and after a real claim; null or absent when simulated. */
  balanceBefore?: number | null;
  balanceAfter?: number | null;
}

/**
 * The buy result (DEMO.md step 5). The real adapter always sets both fields from
 * lib/helius.ts; the fake adapter sends nothing, so it leaves them out.
 */
export interface BuyResult extends AdapterResult {
  /** Compute unit price prepended to the buy, from Helius getPriorityFeeEstimate; null when no estimate. */
  priorityFeeMicroLamports?: number | null;
  /** The RPC the buy went through. */
  rpc?: "Helius devnet" | "public devnet";
}

export interface OpenMarketResult extends AdapterResult {
  marketAddress: string | null;
  /** Explorer link for the market account, null when there is no address. */
  marketExplorerUrl: string | null;
  seedMode: SeedMode | null;
  seed: ForecastSeed;
}

/** Success envelope for every route under app/api. Failures are an ApiError ({ error, hint }) from lib/errors.ts. */
export interface ApiSuccess<T> {
  ok: true;
  data: T;
  mode: "fake" | "real";
  /** Set when ADAPTER_MODE asked for real but the app fell back to fake. */
  adapterNote: string | null;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;
