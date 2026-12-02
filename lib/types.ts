// Shared types for Hyetra. Pages, components, the adapter seam and the API routes
// all import from here, so the shape of a market lives in exactly one place.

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

export interface OpenMarketInput {
  venue: string;
  lat: number;
  lon: number;
  date: string;
  thresholdMm: number;
  /** Ensemble share above threshold, becomes the custom seed price. */
  seedPrice: number;
  L0: number;
}

export interface AdapterResult {
  /** True while the action runs through a mock instead of a real transaction. */
  simulated: boolean;
  signature: string | null;
  note: string;
}

export type OpenMarketResult = AdapterResult & { marketAddress: string | null };

/** Shared envelope for every route under app/api. */
export type ApiResponse<T> =
  | { ok: true; data: T; mode: "fake" | "real" }
  | { ok: false; error: { code: string; message: string } };
