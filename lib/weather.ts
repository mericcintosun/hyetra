// Open-Meteo integration (keyless, real from the first commit).
// - Geocoding API: venue name to coordinates.
// - Ensemble API: 51 ECMWF IFS members of hourly precipitation, summed per local day.
// - Forecast/Archive API: the observed daily total that settles a market.
// These run in the browser (CORS is open) and on the server.

export interface Place {
  id: number;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export interface EnsembleDay {
  /** Daily precipitation total per member, mm. */
  totals: number[];
  model: string;
  url: string;
}

export interface Observation {
  mm: number;
  url: string;
  raw: unknown;
}

const ENSEMBLE_MODEL = "ecmwf_ifs025";

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Geocoding failed (${res.status})`);
  const json = (await res.json()) as { results?: Place[] };
  return json.results ?? [];
}

export function ensembleUrl(lat: number, lon: number): string {
  return `https://ensemble-api.open-meteo.com/v1/ensemble?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&hourly=precipitation&models=${ENSEMBLE_MODEL}&forecast_days=15&timezone=auto`;
}

const ENSEMBLE_CACHE_TTL_MS = 10 * 60 * 1000;
const ensembleCache = new Map<string, { day: EnsembleDay; at: number }>();

/**
 * Fetches the ensemble and returns one daily total per member for `date`.
 * Throws when the date is outside the 15 day ensemble horizon. Cached by cell and
 * date for 10 minutes, so the threshold and cover steps reuse the date step's fetch.
 */
export async function fetchEnsembleDay(lat: number, lon: number, date: string, signal?: AbortSignal): Promise<EnsembleDay> {
  const url = ensembleUrl(lat, lon);
  const key = `${url}|${date}`;
  const hit = ensembleCache.get(key);
  if (hit && Date.now() - hit.at <= ENSEMBLE_CACHE_TTL_MS) return hit.day;

  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Ensemble request failed (${res.status})`);
  const day: EnsembleDay = { totals: ensembleTotals(await res.json(), date), model: ENSEMBLE_MODEL, url };
  if (ensembleCache.size >= 100) ensembleCache.clear();
  ensembleCache.set(key, { day, at: Date.now() });
  return day;
}

/**
 * Pure parser shared by the browser fetch above and the server core: one daily
 * total per member for `date`. Throws a plain Error with a visitor-safe message.
 */
export function ensembleTotals(json: unknown, date: string): number[] {
  const hourly = (json as { hourly?: Record<string, Array<number | null> | string[]> } | null)?.hourly;
  if (!hourly || !Array.isArray(hourly.time)) throw new Error("Ensemble response had no hourly data");

  const times = hourly.time as string[];
  const idx = times.map((t, i) => (t.startsWith(date) ? i : -1)).filter((i) => i >= 0);
  if (idx.length === 0) throw new Error("That date is outside the 15 day ensemble window");

  // Keys: "precipitation" (control run) and "precipitation_member01".."precipitation_member50".
  const memberKeys = Object.keys(hourly).filter((k) => k === "precipitation" || /^precipitation_member\d+$/.test(k));
  const totals = memberKeys.map((k) => {
    const series = hourly[k] as Array<number | null>;
    const sum = idx.reduce((acc, i) => acc + (series[i] ?? 0), 0);
    return Math.round(sum * 10) / 10;
  });
  if (totals.length === 0) throw new Error("Ensemble response had no precipitation members");
  return totals;
}

export const ENSEMBLE_MODEL_NAME = ENSEMBLE_MODEL;

export function membersAbove(totals: number[], thresholdMm: number): number {
  return totals.filter((t) => t > thresholdMm).length;
}

/** The observed daily precipitation sum for the grid cell, used for settlement. */
export async function fetchObservedPrecip(lat: number, lon: number, date: string): Promise<Observation> {
  const ageDays = (Date.now() - new Date(`${date}T00:00:00Z`).getTime()) / 86_400_000;
  // The archive lags about five days; younger dates come from the forecast API's past window.
  const host = ageDays > 7 ? "https://archive-api.open-meteo.com/v1/archive" : "https://api.open-meteo.com/v1/forecast";
  const url = `${host}?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&daily=precipitation_sum&timezone=auto&start_date=${date}&end_date=${date}`;
  const res = await fetch(url, { next: { revalidate: 3600 } } as RequestInit);
  if (!res.ok) throw new Error(`Observation request failed (${res.status})`);
  const raw = (await res.json()) as { daily?: { precipitation_sum?: Array<number | null> } };
  const mm = raw.daily?.precipitation_sum?.[0];
  if (mm === null || mm === undefined) throw new Error("No observed value for that date yet");
  return { mm, url, raw };
}

/** Approximate grid cell edge for the 0.25 degree ensemble at a latitude, km. */
export function gridCellKm(lat: number): { ns: number; ew: number } {
  const ns = 0.25 * 111;
  const ew = 0.25 * 111 * Math.cos((lat * Math.PI) / 180);
  return { ns: Math.round(ns), ew: Math.round(ew) };
}
