// Seed market helpers for Hyetra. Each record is one outdoor event, one venue grid
// cell, one date and one rain threshold, priced by an Open-Meteo ensemble snapshot.
// The records live in lib/data/seed.json (fixed ids so /result/[id] links stay
// stable). Pages read them through lib/adapter.ts, never directly.
import { seedMarkets } from "@/lib/data/seed";
import type { RainMarket, VenueShortcut } from "@/lib/types";

export type { MarketStatus, RainMarket, VenueShortcut } from "@/lib/types";

export const markets: RainMarket[] = seedMarkets;

export function getMarket(id: string): RainMarket | undefined {
  return markets.find((m) => m.id === id);
}

export const openMarkets = markets.filter((m) => m.status === "open");
export const settledMarkets = markets.filter((m) => m.status !== "open");

/** Model and market disagree by at least this many probability points. */
export const GAP_ALERT = 0.1;

export function modelGap(m: RainMarket): number {
  return m.modelNow - m.marketPrice;
}

export type GapBadge = "Model says wetter" | "Model says drier";

/** The badge for a model minus market gap, or null when the two agree within GAP_ALERT. */
export function gapBadge(gap: number): GapBadge | null {
  if (!Number.isFinite(gap) || Math.abs(gap) < GAP_ALERT) return null;
  return gap > 0 ? "Model says wetter" : "Model says drier";
}

/** One card of the model against market board (DEMO.md step 8). */
export interface BoardRow {
  id: string;
  city: string;
  venue: string;
  lat: number;
  lon: number;
  date: string;
  thresholdMm: number;
  marketPrice: number;
  /** Share of ensemble runs above the line: the fresh recount, or the seed value when the recount failed. */
  modelNow: number;
  members: number;
  above: number;
  /** "ensemble" for a fresh Open-Meteo recount, "seed" for the stored seed forecast. */
  forecast: "ensemble" | "seed";
  /** True when the market has a devnet address (opened by this server), false for a seed record. */
  onDevnet: boolean;
  gap: number;
  badge: GapBadge | null;
}

/** Pure: a board card from a market and its recount (null when the recount failed, so the seed modelNow stays). */
export function boardRow(m: RainMarket, recount: { share: number; above: number; members: number } | null): BoardRow {
  const modelNow = recount ? recount.share : m.modelNow;
  const gap = modelGap({ ...m, modelNow });
  return {
    id: m.id,
    city: m.city,
    venue: m.venue,
    lat: m.lat,
    lon: m.lon,
    date: m.date,
    thresholdMm: m.thresholdMm,
    marketPrice: m.marketPrice,
    modelNow,
    members: recount ? recount.members : m.members,
    above: recount ? recount.above : Math.round(m.modelNow * m.members),
    forecast: recount ? "ensemble" : "seed",
    onDevnet: Boolean(m.marketAddress),
    gap,
    badge: gapBadge(gap),
  };
}

/** The first five markets as one tap venue shortcuts for step 1 of the hedge flow. */
export function shortcutsFrom(list: RainMarket[]): VenueShortcut[] {
  return list.slice(0, 5).map((m) => ({ label: m.city, venue: m.venue, lat: m.lat, lon: m.lon }));
}

/** Venues offered as one tap shortcuts on step 1 of the hedge flow. */
export const venueShortcuts: VenueShortcut[] = shortcutsFrom(markets);
