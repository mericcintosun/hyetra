// Server side ensemble count for POST /api/markets/open. The browser already showed
// the visitor this number; the server counts again so the opening price cannot be
// typed in by hand. Shared by both adapters through the route, so the wow path has
// no branch that only the real mode reaches.
//
// Cache: the per-member day totals are kept per instance for FORECAST_CACHE_TTL_MS,
// keyed by `lat.toFixed(2),lon.toFixed(2),date` and capped at FORECAST_CACHE_CAP keys,
// so a judge's repeat city skips the Open-Meteo round trip. Cache only, never truth.
import { MARKET_LOG_PREFIX } from "@/lib/config";
import { CoreError } from "@/lib/errors";
import { ensembleShare } from "@/lib/market-math";
import { fetchJson } from "@/lib/net";
import type { ForecastSeed } from "@/lib/types";
import { ENSEMBLE_MODEL_NAME, ensembleTotals, ensembleUrl } from "@/lib/weather";

export const FORECAST_CACHE_TTL_MS = 10 * 60 * 1000;
export const FORECAST_CACHE_CAP = 100;

const cache = new Map<string, { totals: number[]; url: string; at: number }>();

export function forecastCacheKey(lat: number, lon: number, date: string): string {
  return `${lat.toFixed(2)},${lon.toFixed(2)},${date}`;
}

function cached(key: string, now: number): { totals: number[]; url: string } | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (now - hit.at > FORECAST_CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit;
}

function remember(key: string, totals: number[], url: string, now: number): void {
  cache.delete(key);
  while (cache.size >= FORECAST_CACHE_CAP) {
    const oldest = cache.keys().next();
    if (oldest.done) break;
    cache.delete(oldest.value);
  }
  cache.set(key, { totals, url, at: now });
}

export async function fetchForecastSeed(lat: number, lon: number, date: string, thresholdMm: number): Promise<ForecastSeed> {
  const started = Date.now();
  const key = forecastCacheKey(lat, lon, date);
  const hit = cached(key, started);
  let totals: number[];
  let url: string;
  if (hit) {
    totals = hit.totals;
    url = hit.url;
    console.info(`${MARKET_LOG_PREFIX} forecast_cache hit`);
  } else {
    console.info(`${MARKET_LOG_PREFIX} forecast_cache miss`);
    url = ensembleUrl(lat, lon);
    const json = await fetchJson(url, undefined, "Open-Meteo Ensemble");
    try {
      totals = ensembleTotals(json, date);
    } catch (e) {
      const outside = e instanceof Error && /outside/.test(e.message);
      if (outside) throw new CoreError("invalid_input", "That date is outside the 15 day ensemble window. Pick a day in the next 15 days.");
      throw new CoreError("parse_failure", "The Open-Meteo ensemble response had no usable precipitation members.");
    }
    remember(key, totals, url, Date.now());
  }
  const s = ensembleShare(totals, thresholdMm);
  console.info(`${MARKET_LOG_PREFIX} forecast_seed members=${s.members} above=${s.above} ms=${Date.now() - started}`);
  return { ...s, model: ENSEMBLE_MODEL_NAME, url };
}
