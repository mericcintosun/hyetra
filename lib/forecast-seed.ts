// Server side ensemble count for POST /api/markets/open. The browser already showed
// the visitor this number; the server counts again so the opening price cannot be
// typed in by hand. Shared by both adapters through the route, so the wow path has
// no branch that only the real mode reaches.
import { MARKET_LOG_PREFIX } from "@/lib/config";
import { CoreError } from "@/lib/errors";
import { ensembleShare } from "@/lib/market-math";
import { fetchJson } from "@/lib/net";
import type { ForecastSeed } from "@/lib/types";
import { ENSEMBLE_MODEL_NAME, ensembleTotals, ensembleUrl } from "@/lib/weather";

export async function fetchForecastSeed(lat: number, lon: number, date: string, thresholdMm: number): Promise<ForecastSeed> {
  const started = Date.now();
  const url = ensembleUrl(lat, lon);
  const json = await fetchJson(url, undefined, "Open-Meteo Ensemble");
  let totals: number[];
  try {
    totals = ensembleTotals(json, date);
  } catch (e) {
    const outside = e instanceof Error && /outside/.test(e.message);
    if (outside) throw new CoreError("invalid_input", "That date is outside the 15 day ensemble window. Pick a day in the next 15 days.");
    throw new CoreError("parse_failure", "The Open-Meteo ensemble response had no usable precipitation members.");
  }
  const s = ensembleShare(totals, thresholdMm);
  console.info(`${MARKET_LOG_PREFIX} forecast_seed members=${s.members} above=${s.above} ms=${Date.now() - started}`);
  return { ...s, model: ENSEMBLE_MODEL_NAME, url };
}
