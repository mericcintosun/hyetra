// pm-AMM pricing and market adapters for Hyetra.
//
// Math: the Gaussian-score pm-AMM from the Paradigm paper (Moallemi & Robinson).
// With YES reserve x, NO reserve y and liquidity L, the invariant is
//   (y - x) * PHI((y - x) / L) + L * phi((y - x) / L) - y = 0
// and the YES price is PHI((y - x) / L). The dynamic form scales liquidity as
//   L_eff = L0 * sqrt(T - t)
// so LP loss stays at a constant rate while the rain forecast sharpens toward the
// event date. Everything in this file runs client side for live quotes.
//
// Later: compare quoteBuyYes / costToCover with `@pm-amm/sdk/math` (the only SDK
// entry a browser file may import) and switch if they match.

const SQRT2 = Math.SQRT2;
const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);

function erf(x: number): number {
  // Abramowitz and Stegun 7.1.26, max error 1.5e-7.
  const s = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}

export function normCdf(z: number): number {
  return 0.5 * (1 + erf(z / SQRT2));
}

export function normPdf(z: number): number {
  return INV_SQRT_2PI * Math.exp(-0.5 * z * z);
}

/** Inverse standard normal CDF (Acklam's rational approximation). */
export function normInv(p: number): number {
  const q = Math.min(Math.max(p, 1e-9), 1 - 1e-9);
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (q < lo) {
    const r = Math.sqrt(-2 * Math.log(q));
    return (((((c[0] * r + c[1]) * r + c[2]) * r + c[3]) * r + c[4]) * r + c[5]) / ((((d[0] * r + d[1]) * r + d[2]) * r + d[3]) * r + 1);
  }
  if (q > 1 - lo) {
    const r = Math.sqrt(-2 * Math.log(1 - q));
    return -(((((c[0] * r + c[1]) * r + c[2]) * r + c[3]) * r + c[4]) * r + c[5]) / ((((d[0] * r + d[1]) * r + d[2]) * r + d[3]) * r + 1);
  }
  const r = q - 0.5;
  const s = r * r;
  return ((((((a[0] * s + a[1]) * s + a[2]) * s + a[3]) * s + a[4]) * s + a[5]) * r) / (((((b[0] * s + b[1]) * s + b[2]) * s + b[3]) * s + b[4]) * s + 1);
}

/** Effective liquidity of the dynamic pm-AMM with `daysLeft` until the event closes. */
export function effectiveLiquidity(L0: number, daysLeft: number): number {
  return L0 * Math.sqrt(Math.max(daysLeft, 1 / 24));
}

export function daysUntil(date: string, now = new Date()): number {
  const close = new Date(`${date}T23:59:59Z`).getTime();
  return Math.max((close - now.getTime()) / 86_400_000, 0);
}

interface Pool {
  x: number;
  y: number;
  L: number;
}

/** Reserves that put the YES price at p for liquidity L (a custom seed pool). */
export function poolAtPrice(p: number, L: number): Pool {
  const z = normInv(p);
  const u = L * z;
  const y = u * normCdf(z) + L * normPdf(z);
  return { x: y - u, y, L };
}

function g(u: number, L: number): number {
  return u * normCdf(u / L) + L * normPdf(u / L);
}

export interface BuyQuote {
  usdcIn: number;
  yesOut: number;
  avgPrice: number;
  priceBefore: number;
  priceAfter: number;
  /** Payout if YES settles, in USDC (1 per YES token). */
  payoutIfRain: number;
}

/** Buy YES with `usdcIn`: mint complete sets, sell the NO side into the pool. */
export function quoteBuyYes(p: number, L: number, usdcIn: number): BuyQuote {
  const pool = poolAtPrice(p, L);
  const c = Math.max(usdcIn, 0);
  const y2 = pool.y + c;
  let lo = pool.y - pool.x;
  let hi = lo + L;
  while (g(hi, L) < y2) hi += L * 2;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (g(mid, L) < y2) lo = mid;
    else hi = mid;
  }
  const u2 = (lo + hi) / 2;
  const x2 = y2 - u2;
  const yesOut = c + (pool.x - x2);
  return {
    usdcIn: c,
    yesOut,
    avgPrice: yesOut > 0 ? c / yesOut : p,
    priceBefore: p,
    priceAfter: normCdf(u2 / L),
    payoutIfRain: yesOut,
  };
}

/** USDC needed so that the YES tokens bought pay out `lossUsdc` if it rains. */
export function costToCover(p: number, L: number, lossUsdc: number): BuyQuote {
  let lo = 0;
  let hi = Math.max(lossUsdc, 0);
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (quoteBuyYes(p, L, mid).yesOut < lossUsdc) lo = mid;
    else hi = mid;
  }
  return quoteBuyYes(p, L, hi);
}

/**
 * USDC a single swap needs to move a pool at price `from` to price `to`, and which side
 * to buy. Used by the swap-pulled fallback: a standard 50% market is pulled to the
 * forecast with its first swap. Buying NO to reach p mirrors buying YES to reach 1 - p.
 */
export function costToMovePrice(from: number, to: number, L: number): { side: "yes" | "no"; usdcIn: number } {
  const side = to >= from ? "yes" : "no";
  const a = side === "yes" ? from : 1 - from;
  const b = side === "yes" ? to : 1 - to;
  if (b <= a) return { side, usdcIn: 0 };
  let lo = 0;
  let hi = L;
  while (quoteBuyYes(a, L, hi).priceAfter < b && hi < L * 1e6) hi *= 2;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (quoteBuyYes(a, L, mid).priceAfter < b) lo = mid;
    else hi = mid;
  }
  return { side, usdcIn: hi };
}

/* ------------------------------------------------------------------------- */
/* Market adapters. Mocked until the pm-AMM SDK and a wallet are wired.        */
/* ------------------------------------------------------------------------- */

// These mocks back fakeAdapter only. The real pm-AMM open and buy live in
// lib/adapter-real.ts (server only); claim stays on this mock in Phase 2.
import type { AdapterResult, OpenMarketInput, OpenMarketResult } from "@/lib/types";
export type { AdapterResult, OpenMarketInput, OpenMarketResult } from "@/lib/types";

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function openForecastSeededMarket(input: OpenMarketInput): Promise<OpenMarketResult> {
  await pause(650);
  return {
    simulated: true,
    source: "sample",
    signature: null,
    explorerUrl: null,
    marketAddress: null,
    marketExplorerUrl: null,
    seedMode: null,
    seed: input.seed,
    note: `Simulated: a custom seed market at ${(input.seed.seedPrice * 100).toFixed(0)}% for ${input.placeName} on ${input.date}.`,
  };
}

export async function buyYes(marketAddress: string | null, usdcIn: number): Promise<AdapterResult> {
  await pause(450);
  return {
    simulated: true,
    source: "sample",
    signature: null,
    explorerUrl: null,
    note: `Simulated buy of ${usdcIn.toFixed(2)} USDC of YES${marketAddress ? ` on ${marketAddress}` : ""}.`,
  };
}

export async function claimWinnings(marketAddress: string | null): Promise<AdapterResult> {
  await pause(450);
  return { simulated: true, source: "sample", signature: null, explorerUrl: null, note: `Simulated claim${marketAddress ? ` on ${marketAddress}` : ""}.` };
}
