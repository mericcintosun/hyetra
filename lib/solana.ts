// Solana reads for Hyetra, server side only (about page, result page, real adapter).
// Keyed path: HELIUS_RPC_URL (server-only). Keyless path: the public devnet endpoint.
// All values come from lib/config.ts; this file never reads process.env.
import { getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { Connection, PublicKey, type ConnectionConfig } from "@solana/web3.js";
import { EXPLORER_CLUSTER, MUSDC_DECIMALS, MUSDC_MINT, PMAMM_PROGRAM_ID, REGISTRY_PROGRAM_ID, RPC_LABEL, SERVER_RPC_URL } from "@/lib/config";
import { boundedFetch } from "@/lib/net";

export function rpcLabel(): "Helius devnet" | "public devnet" {
  return RPC_LABEL;
}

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

export interface ChainPulse {
  slot: number;
  rpc: string;
  pmAmmProgram: { id: string; executable: boolean } | null;
  /** Hyetra settlement registry (contracts/), when NEXT_PUBLIC_PROGRAM_ID is set. */
  registry: { id: string; executable: boolean } | null;
}

async function programStatus(id: string | undefined) {
  if (!id) return null;
  const info = await getConnection().getAccountInfo(new PublicKey(id));
  return { id, executable: Boolean(info?.executable) };
}

/** One live read of devnet: current slot, and whether both programs are reachable. */
export async function getChainPulse(): Promise<ChainPulse> {
  const slot = await getConnection().getSlot();
  const [pmAmmProgram, registry] = await Promise.all([programStatus(PMAMM_PROGRAM_ID), programStatus(REGISTRY_PROGRAM_ID)]);
  return { slot, rpc: rpcLabel(), pmAmmProgram, registry };
}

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

const clusterQuery = () => (EXPLORER_CLUSTER === "mainnet-beta" ? "" : `?cluster=${encodeURIComponent(EXPLORER_CLUSTER)}`);

export function explorerUrl(address: string): string {
  return `https://explorer.solana.com/address/${address}${clusterQuery()}`;
}

export function explorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}${clusterQuery()}`;
}
