// Pure, browser-safe pricing helpers shared by the hedge flow, the server and the tests.

/** The opening price stays off the 0 and 1 edges, where the pm-AMM curve has no depth. */
export const SEED_PRICE_MIN = 0.02;
export const SEED_PRICE_MAX = 0.98;

export function clampSeedPrice(p: number): number {
  if (!Number.isFinite(p)) return SEED_PRICE_MIN;
  return Math.min(Math.max(p, SEED_PRICE_MIN), SEED_PRICE_MAX);
}

/** Opening price for the pm-AMM: the ensemble share, kept off the 0 and 1 edges. */
export function seedPrice(above: number, total: number): number {
  return clampSeedPrice(total > 0 ? above / total : 0);
}

export interface EnsembleShare {
  members: number;
  above: number;
  /** Raw share of members above the threshold, 0..1. */
  share: number;
  /** The share clamped to [SEED_PRICE_MIN, SEED_PRICE_MAX]. */
  seedPrice: number;
}

/** Counts members strictly above the threshold and turns the share into a seed price. */
export function ensembleShare(totals: number[], thresholdMm: number): EnsembleShare {
  const members = totals.length;
  const above = totals.filter((t) => t > thresholdMm).length;
  const share = members > 0 ? above / members : 0;
  return { members, above, share, seedPrice: seedPrice(above, members) };
}

/** USDC amount to raw 6 decimal units, rounded down. */
export function toRawUsdc(usdc: number, decimals = 6): bigint {
  if (!Number.isFinite(usdc) || usdc <= 0) return BigInt(0);
  return BigInt(Math.floor(usdc * 10 ** decimals));
}
