// The guided hedge flow (Structure S3). Every answer lives in the URL query, so
// browser back and forward move between steps without losing input.

export const FLOW_STEPS = [
  { slug: "venue", label: "Venue", question: "Where is the event?", summary: "Search the venue. Hyetra pins the forecast grid cell that will price and settle your market." },
  { slug: "date", label: "Date", question: "Which day?", summary: "Pick the day. 51 ensemble runs give their rain total for that cell and date." },
  { slug: "threshold", label: "Threshold", question: "How much rain hurts?", summary: "Set the line in millimetres. The share of runs above it becomes the opening price." },
  { slug: "cover", label: "Cover", question: "What would rain cost you?", summary: "Enter your loss. The pm-AMM quote shows what the hedge costs and what it pays." },
] as const;

export type StepSlug = (typeof FLOW_STEPS)[number]["slug"];

export interface FlowState {
  venue: string;
  lat: number | null;
  lon: number | null;
  date: string;
  mm: number;
  loss: number;
}

export const DEFAULT_FLOW: FlowState = { venue: "", lat: null, lon: null, date: "", mm: 5, loss: 400 };

type Query = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function num(v: string | undefined): number | null {
  if (v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function parseFlow(q: Query): FlowState {
  return {
    venue: one(q.venue) ?? "",
    lat: num(one(q.lat)),
    lon: num(one(q.lon)),
    date: /^\d{4}-\d{2}-\d{2}$/.test(one(q.date) ?? "") ? (one(q.date) as string) : "",
    mm: num(one(q.mm)) ?? DEFAULT_FLOW.mm,
    loss: num(one(q.loss)) ?? DEFAULT_FLOW.loss,
  };
}

export function flowQuery(s: FlowState): string {
  const p = new URLSearchParams();
  if (s.venue) p.set("venue", s.venue);
  if (s.lat !== null) p.set("lat", s.lat.toFixed(3));
  if (s.lon !== null) p.set("lon", s.lon.toFixed(3));
  if (s.date) p.set("date", s.date);
  p.set("mm", String(s.mm));
  p.set("loss", String(s.loss));
  return p.toString();
}

export function isStep(slug: string): slug is StepSlug {
  return FLOW_STEPS.some((s) => s.slug === slug);
}

/**
 * The model against market board (DEMO.md step 8) lives under the same route,
 * /hedge/board, next to the four steps. It is not a step of the flow: it asks for
 * nothing and starts the cover step for the venue a judge picks.
 */
export const BOARD_SLUG = "board" as const;
export type HedgeRouteSlug = StepSlug | typeof BOARD_SLUG;

export function isHedgeRoute(slug: string): slug is HedgeRouteSlug {
  return slug === BOARD_SLUG || isStep(slug);
}

/** Pricing liquidity used for new markets: L_eff = L0 * sqrt(days left). */
export const DEFAULT_L0 = 160;
