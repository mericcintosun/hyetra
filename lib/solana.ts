// Solana reads for Hyetra, server side only (about page, result page, real adapter).
// Keyed path: HELIUS_RPC_URL (server-only). Keyless path: the public devnet endpoint.
// All values come from lib/config.ts; this file never reads process.env.
import { getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { Connection, PublicKey, type ConnectionConfig } from "@solana/web3.js";
import { MUSDC_DECIMALS, MUSDC_MINT, SERVER_RPC_URL } from "@/lib/config";
import { boundedFetch } from "@/lib/net";

// Pages import the link helpers from lib/explorer.ts directly and load this file only
// through a dynamic import, so a page render never depends on web3.js loading.
export { explorerTxUrl, explorerUrl, rpcLabel } from "@/lib/explorer";

let shared: Connection | null = null;

/** One Connection per server process. Every RPC request is bounded by lib/net.ts boundedFetch. */
export function getConnection(): Connection {
  if (!shared) {
    shared = new Connection(SERVER_RPC_URL, {
      commitment: "confirmed",
      fetch: boundedFetch as unknown as ConnectionConfig["fetch"],
    });
  }
  return shared;
}

// The devnet pulse is plain JSON-RPC in lib/chain-pulse.ts (no web3.js); re-exported here.
export { getChainPulse, type ChainPulse } from "@/lib/chain-pulse";

export interface MarketAccount {
  address: string;
  lamports: number;
  dataBytes: number;
  owner: string;
}

/** Reads a pm-AMM market account. Returns null when the address has no account. */
export async function readMarketAccount(address: string): Promise<MarketAccount | null> {
  const conn = getConnection();
  const info = await conn.getAccountInfo(new PublicKey(address));
  if (!info) return null;
  // Not decoded yet: live market list decoding with the pm-AMM IDL is a later phase.
  return { address, lamports: info.lamports, dataBytes: info.data.length, owner: info.owner.toBase58() };
}

/**
 * The mUSDC balance of `owner`'s associated token account, through getConnection()
 * (bounded fetch, one retry). Returns null when the account does not exist or the read
 * fails, so a page render never throws on it.
 */
export async function readUsdcBalance(owner: string): Promise<number | null> {
  try {
    const ata = getAssociatedTokenAddressSync(new PublicKey(MUSDC_MINT), new PublicKey(owner));
    const acc = await getAccount(getConnection(), ata, "confirmed");
    return Number(acc.amount) / 10 ** MUSDC_DECIMALS;
  } catch {
    return null;
  }
}
