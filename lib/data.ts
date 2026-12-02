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

/** The first five markets as one tap venue shortcuts for step 1 of the hedge flow. */
export function shortcutsFrom(list: RainMarket[]): VenueShortcut[] {
  return list.slice(0, 5).map((m) => ({ label: m.city, venue: m.venue, lat: m.lat, lon: m.lon }));
}

/** Venues offered as one tap shortcuts on step 1 of the hedge flow. */
export const venueShortcuts: VenueShortcut[] = shortcutsFrom(markets);
