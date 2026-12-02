// Bounded outbound HTTP for the server core. Every call this app adds goes through
// fetchJson: an AbortController timeout of HTTP_TIMEOUT_MS and exactly HTTP_RETRIES
// (one) retry on a timeout, a network failure or a 5xx. Errors come out typed.
import { HTTP_RETRIES, HTTP_TIMEOUT_MS } from "@/lib/config";
import { CoreError } from "@/lib/errors";

async function attempt(url: string, init: RequestInit | undefined, label: string): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), HTTP_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: ctrl.signal });
  } catch {
    clearTimeout(timer);
    if (ctrl.signal.aborted) throw new CoreError("upstream_timeout", `${label} did not answer within ${HTTP_TIMEOUT_MS / 1000} s.`);
    throw new CoreError("upstream_error", `${label} could not be reached.`);
  }
  clearTimeout(timer);
  if (!res.ok) {
    throw new CoreError("upstream_error", `${label} answered with HTTP ${res.status}.`);
  }
  try {
    return (await res.json()) as unknown;
  } catch {
    throw new CoreError("parse_failure", `${label} sent a response that is not JSON.`);
  }
}

function retryable(e: unknown): boolean {
  if (!(e instanceof CoreError)) return true;
  if (e.code === "upstream_timeout") return true;
  // 5xx, network failures and 429 (the public devnet RPC rate-limits) are worth one retry;
  // any other 4xx means the request itself is wrong and would fail again.
  return e.code === "upstream_error" && (/HTTP 429/.test(e.hint) || !/HTTP 4\d\d/.test(e.hint));
}

/**
 * GET or POST JSON with a timeout and one retry. `label` names the service in the
 * typed error hint ("Open-Meteo Ensemble", "pm-AMM faucet"); the URL is never echoed.
 */
export async function fetchJson(url: string, init?: RequestInit, label = "The upstream service"): Promise<unknown> {
  // One first try, then exactly one retry when HTTP_RETRIES allows it. No loop.
  try {
    return await attempt(url, init, label);
  } catch (first) {
    if (HTTP_RETRIES < 1 || !retryable(first)) throw asCore(first, label);
    try {
      // Short backoff so a rate-limited endpoint has a moment before the single retry.
      await new Promise((r) => setTimeout(r, 400));
      return await attempt(url, init, label);
    } catch (second) {
      throw asCore(second, label);
    }
  }
}

/**
 * A fetch with the same bounds for the Solana JSON-RPC Connection: HTTP_TIMEOUT_MS per
 * request and exactly one retry on a timeout or network failure. HTTP errors are
 * returned as responses so web3.js can read the RPC error body.
 */
export async function boundedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const once = async (): Promise<Response> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), HTTP_TIMEOUT_MS);
    try {
      return await fetch(input, { ...init, signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
  };
  try {
    return await once();
  } catch (first) {
    if (HTTP_RETRIES < 1) throw first;
    return once();
  }
}

function asCore(e: unknown, label: string): CoreError {
  return e instanceof CoreError ? e : new CoreError("upstream_error", `${label} failed.`);
}
