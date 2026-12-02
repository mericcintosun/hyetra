// Seed markets for Hyetra. Each record is one outdoor event, one venue grid cell,
// one date and one rain threshold, priced by an Open-Meteo ensemble snapshot.
// Fixed ids so /result/[id] links stay stable. marketAddress stays undefined until
// the market is really opened on devnet (see lib/pmamm.ts openForecastSeededMarket).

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

export const markets: RainMarket[] = [
  {
    id: "goreme-garden-wedding",
    event: "Garden wedding, 140 guests",
    organizer: "Selin & Emre",
    venue: "Göreme vineyard terrace",
    city: "Göreme, Nevşehir",
    country: "Türkiye",
    lat: 38.643,
    lon: 34.829,
    date: "2026-12-13",
    thresholdMm: 5,
    members: 51,
    membersAbove: 19,
    modelNow: 0.37,
    marketPrice: 0.37,
    liquidityL0: 160,
    volumeUsdc: 612,
    trades: 9,
    organizerLossUsdc: 400,
    status: "open",
    openedAt: "2026-12-02",
  },
  {
    id: "kadikoy-saturday-market",
    event: "Saturday street market, 60 stalls",
    organizer: "Moda Pazarı collective",
    venue: "Moda Caddesi",
    city: "Kadıköy, Istanbul",
    country: "Türkiye",
    lat: 40.987,
    lon: 29.026,
    date: "2026-12-05",
    thresholdMm: 3,
    members: 51,
    membersAbove: 28,
    modelNow: 0.55,
    marketPrice: 0.37,
    liquidityL0: 120,
    volumeUsdc: 1480,
    trades: 23,
    organizerLossUsdc: 900,
    status: "open",
    openedAt: "2026-11-29",
  },
  {
    id: "lx-factory-rooftop-set",
    event: "Rooftop DJ set, 300 tickets",
    organizer: "Sótão Sessions",
    venue: "LX Factory roof",
    city: "Lisbon",
    country: "Portugal",
    lat: 38.703,
    lon: -9.178,
    date: "2026-12-12",
    thresholdMm: 2,
    members: 51,
    membersAbove: 22,
    modelNow: 0.43,
    marketPrice: 0.41,
    liquidityL0: 200,
    volumeUsdc: 2240,
    trades: 31,
    organizerLossUsdc: 2500,
    status: "open",
    openedAt: "2026-12-01",
  },
  {
    id: "mueller-farmers-market",
    event: "Farmers market, 45 vendors",
    organizer: "Mueller Growers Co-op",
    venue: "Mueller Lake Park",
    city: "Austin, Texas",
    country: "United States",
    lat: 30.297,
    lon: -97.705,
    date: "2026-12-06",
    thresholdMm: 5,
    members: 51,
    membersAbove: 6,
    modelNow: 0.12,
    marketPrice: 0.13,
    liquidityL0: 150,
    volumeUsdc: 380,
    trades: 7,
    organizerLossUsdc: 650,
    status: "open",
    openedAt: "2026-11-30",
  },
  {
    id: "kirstenbosch-sunset-concert",
    event: "Sunset concert, 1,200 seats",
    organizer: "Fynbos Live",
    venue: "Kirstenbosch amphitheatre",
    city: "Cape Town",
    country: "South Africa",
    lat: -33.988,
    lon: 18.432,
    date: "2026-12-14",
    thresholdMm: 4,
    members: 51,
    membersAbove: 9,
    modelNow: 0.18,
    marketPrice: 0.31,
    liquidityL0: 260,
    volumeUsdc: 3920,
    trades: 44,
    organizerLossUsdc: 6000,
    status: "open",
    openedAt: "2026-11-28",
  },
  {
    id: "palermo-plaza-wedding",
    event: "Plaza wedding, 90 guests",
    organizer: "Lucía Ferreyra",
    venue: "Plaza Serrano patio",
    city: "Buenos Aires",
    country: "Argentina",
    lat: -34.588,
    lon: -58.43,
    date: "2026-12-11",
    thresholdMm: 5,
    members: 51,
    membersAbove: 15,
    modelNow: 0.29,
    marketPrice: 0.3,
    liquidityL0: 140,
    volumeUsdc: 520,
    trades: 8,
    organizerLossUsdc: 1200,
    status: "open",
    openedAt: "2026-12-01",
  },
  {
    id: "fitzroy-night-market",
    event: "Night food market, 38 trucks",
    organizer: "Gertrude St Traders",
    venue: "Fitzroy Gardens east lawn",
    city: "Melbourne",
    country: "Australia",
    lat: -37.813,
    lon: 144.98,
    date: "2026-12-09",
    thresholdMm: 3,
    members: 51,
    membersAbove: 20,
    modelNow: 0.39,
    marketPrice: 0.4,
    liquidityL0: 180,
    volumeUsdc: 1105,
    trades: 17,
    organizerLossUsdc: 1800,
    status: "open",
    openedAt: "2026-11-30",
  },
  {
    id: "montjuic-winter-cinema",
    event: "Open air cinema, 400 seats",
    organizer: "Cine a la Fresca",
    venue: "Montjuïc castle moat",
    city: "Barcelona",
    country: "Spain",
    lat: 41.364,
    lon: 2.166,
    date: "2026-12-16",
    thresholdMm: 1,
    members: 51,
    membersAbove: 13,
    modelNow: 0.25,
    marketPrice: 0.26,
    liquidityL0: 170,
    volumeUsdc: 460,
    trades: 6,
    organizerLossUsdc: 1500,
    status: "open",
    openedAt: "2026-12-02",
  },
  {
    id: "alsancak-harbour-fair",
    event: "Harbour craft fair, 80 stands",
    organizer: "Kordon Esnafı",
    venue: "Alsancak Kordon promenade",
    city: "Izmir",
    country: "Türkiye",
    lat: 38.438,
    lon: 27.142,
    date: "2026-11-24",
    thresholdMm: 5,
    members: 51,
    membersAbove: 31,
    modelNow: 1,
    marketPrice: 1,
    liquidityL0: 150,
    volumeUsdc: 1960,
    trades: 27,
    organizerLossUsdc: 400,
    status: "resolved-yes",
    observedMm: 18.2,
    openedAt: "2026-11-14",
  },
  {
    id: "brockwell-christmas-fete",
    event: "Christmas fete, 2,000 visitors",
    organizer: "Herne Hill Society",
    venue: "Brockwell Park lido lawn",
    city: "London",
    country: "United Kingdom",
    lat: 51.452,
    lon: -0.106,
    date: "2026-11-28",
    thresholdMm: 4,
    members: 51,
    membersAbove: 24,
    modelNow: 0,
    marketPrice: 0,
    liquidityL0: 220,
    volumeUsdc: 2780,
    trades: 38,
    organizerLossUsdc: 3200,
    status: "resolved-no",
    observedMm: 1.4,
    openedAt: "2026-11-18",
  },
];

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

/** Venues offered as one tap shortcuts on step 1 of the hedge flow. */
export const venueShortcuts = markets.slice(0, 5).map((m) => ({
  label: m.city,
  venue: m.venue,
  lat: m.lat,
  lon: m.lon,
}));
