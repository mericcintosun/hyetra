// The devnet pulse (current slot, and whether the pm-AMM program and the Hyetra registry
// are executable) as two plain JSON-RPC reads through lib/net.ts fetchJson.
//
// Why not web3.js: a Connection pulls in @solana/web3.js and its bigint-buffer dependency,
// whose native addon is not compiled on the build image, so every load printed
// "bigint: Failed to load bindings, pure JS will be used". Two read-only RPC calls do not
// need any of that, so the /about page and `npm run proof` no longer load web3.js at all.
// All values come from lib/config.ts; this file never reads process.env.
import { PMAMM_PROGRAM_ID, REGISTRY_PROGRAM_ID, SERVER_RPC_URL } from "@/lib/config";
import { CoreError } from "@/lib/errors";
import { rpcLabel } from "@/lib/explorer";
import { fetchJson } from "@/lib/net";

export interface ChainPulse {
  slot: number;
  rpc: string;
  pmAmmProgram: { id: string; executable: boolean } | null;
  /** Hyetra settlement registry (contracts/), when NEXT_PUBLIC_PROGRAM_ID is set. */
  registry: { id: string; executable: boolean } | null;
}

const LABEL = "The Solana devnet RPC";

/** One plain JSON-RPC call to SERVER_RPC_URL (retry and fallback live in lib/net.ts fetchJson). */
export async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const body = await fetchJson(
    SERVER_RPC_URL,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    },
    LABEL,
  );
  const msg = body as { result?: T; error?: { code?: number } };
  if (msg && typeof msg === "object" && msg.error) {
    throw new CoreError("upstream_error", `${LABEL} rejected ${method} (code ${msg.error.code ?? "unknown"}).`);
  }
  if (!msg || typeof msg !== "object" || !("result" in msg)) {
    throw new CoreError("parse_failure", `${LABEL} sent a ${method} answer without a result.`);
  }
  return msg.result as T;
}

async function programStatus(id: string | undefined) {
  if (!id) return null;
  const res = await rpc<{ value: { executable?: boolean } | null }>("getAccountInfo", [
    id,
    { encoding: "base64", commitment: "confirmed", dataSlice: { offset: 0, length: 0 } },
  ]);
  return { id, executable: Boolean(res?.value?.executable) };
}

/** One live read of devnet: current slot, and whether both programs are reachable. */
export async function getChainPulse(): Promise<ChainPulse> {
  const slot = await rpc<number>("getSlot", [{ commitment: "confirmed" }]);
  if (typeof slot !== "number") throw new CoreError("parse_failure", `${LABEL} sent a slot that is not a number.`);
  const [pmAmmProgram, registry] = await Promise.all([programStatus(PMAMM_PROGRAM_ID), programStatus(REGISTRY_PROGRAM_ID)]);
  return { slot, rpc: rpcLabel(), pmAmmProgram, registry };
}
