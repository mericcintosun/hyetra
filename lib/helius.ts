// Helius on the step 5 buy (DEMO.md step 5). Server only: reads its settings from
// lib/config.ts and never from process.env, and is imported by lib/adapter-real.ts
// (the buy) and app/result/[id]/page.tsx (the result line).
//
// getPriorityFeeEstimate is a Helius-only JSON-RPC method, so it is called only when
// HELIUS_RPC_URL is set. The call goes through fetchJson in lib/net.ts (8 s timeout,
// one retry, typed CoreError) and the response is checked with zod. The URL holds the
// api-key, so it is passed to fetchJson only, which never echoes it: every error hint
// says "Helius priority fee API", never the URL.
//
// Cache: one estimate per account key set for PRIORITY_FEE_CACHE_TTL_MS (60 s), the
// same per-instance pattern as lib/forecast-seed.ts. A failed or rate-limited call
// returns null and the buy goes out unchanged.
import { z } from "zod";
import { HELIUS_ENABLED, HELIUS_PRIORITY_FEE_LEVEL, MARKET_LOG_PREFIX, PRIORITY_FEE_CACHE_TTL_MS, RPC_LABEL, SERVER_RPC_URL } from "@/lib/config";
import { CoreError } from "@/lib/errors";
import { fetchJson } from "@/lib/net";

export type RpcLabel = "Helius devnet" | "public devnet";

/** The JSON-RPC answer of getPriorityFeeEstimate: either a result with the estimate or an error object. */
export const PriorityFeeResponseSchema = z.object({
  jsonrpc: z.string().optional(),
  result: z.object({ priorityFeeEstimate: z.number().nonnegative() }).optional(),
  error: z.object({ code: z.number(), message: z.string() }).optional(),
});

/** Pure: the estimate in microlamports per compute unit (rounded up), or a typed error. */
export function parsePriorityFee(json: unknown): number {
  const parsed = PriorityFeeResponseSchema.safeParse(json);
  if (!parsed.success) throw new CoreError("parse_failure", "The Helius priority fee API sent an answer Hyetra could not read.");
  if (parsed.data.error) throw new CoreError("upstream_error", `The Helius priority fee API answered with error ${parsed.data.error.code}.`);
  if (!parsed.data.result) throw new CoreError("parse_failure", "The Helius priority fee API sent no estimate.");
  return Math.ceil(parsed.data.result.priorityFeeEstimate);
}

const cache = new Map<string, { fee: number; at: number }>();
const CACHE_CAP = 50;

export function priorityFeeCacheKey(accountKeys: string[]): string {
  return [...accountKeys].sort().join(",");
}

/**
 * Helius priority fee estimate for a transaction touching `accountKeys`, in
 * microlamports per compute unit. Null when HELIUS_RPC_URL is not set or the call
 * fails, so the caller sends the transaction without a compute unit price.
 */
export async function getPriorityFeeEstimate(accountKeys: string[]): Promise<number | null> {
  if (!HELIUS_ENABLED || accountKeys.length === 0) return null;
  const key = priorityFeeCacheKey(accountKeys);
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && now - hit.at <= PRIORITY_FEE_CACHE_TTL_MS) {
    console.info(`${MARKET_LOG_PREFIX} priority_fee cache=hit fee=${hit.fee}`);
    return hit.fee;
  }
  try {
    const json = await fetchJson(
      SERVER_RPC_URL,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "hyetra-fee",
          method: "getPriorityFeeEstimate",
          params: [{ accountKeys, options: { priorityLevel: HELIUS_PRIORITY_FEE_LEVEL } }],
        }),
      },
      "Helius priority fee API"
    );
    const fee = parsePriorityFee(json);
    cache.delete(key);
    while (cache.size >= CACHE_CAP) {
      const oldest = cache.keys().next();
      if (oldest.done) break;
      cache.delete(oldest.value);
    }
    cache.set(key, { fee, at: Date.now() });
    console.info(`${MARKET_LOG_PREFIX} priority_fee cache=miss fee=${fee} ms=${Date.now() - now}`);
    return fee;
  } catch (e) {
    // Only our own code goes to the log, never the URL or the provider text.
    console.info(`${MARKET_LOG_PREFIX} priority_fee_failed code=${e instanceof CoreError ? e.code : "unknown"}`);
    return null;
  }
}

/** Which RPC the server sends through, for the step 5 result line. */
export function rpcInUse(): RpcLabel {
  return RPC_LABEL;
}

/** Pure: the one line shown under the buy on /result/draft. */
export function priorityFeeLine(fee: number | null, rpc: RpcLabel | null): string {
  if (fee !== null && rpc === "Helius devnet") return `Priority fee ${fee.toLocaleString("en-US")} microlamports (Helius)`;
  return "Public devnet RPC, no priority fee estimate";
}

/** Pure: reads the `fee` and `rpc` query values the hedge flow puts on /result/draft. */
export function feeFromQuery(fee: string, rpc: string): { fee: number | null; rpc: RpcLabel | null } {
  const n = /^\d{1,12}$/.test(fee) ? Number(fee) : null;
  const label: RpcLabel | null = rpc === "helius" ? "Helius devnet" : rpc === "public" ? "public devnet" : null;
  return { fee: label === "Helius devnet" ? n : null, rpc: label };
}
