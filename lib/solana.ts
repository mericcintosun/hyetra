// Solana reads for Hyetra, through Helius when a key is set.
// Keyed path: NEXT_PUBLIC_HELIUS_RPC_URL (Helius devnet endpoint with api-key).
// Keyless path: the public devnet endpoint. Same functions, real calls either way.
import { Connection, PublicKey, clusterApiUrl } from "@solana/web3.js";

export function rpcLabel(): "Helius devnet" | "public devnet" {
  return process.env.NEXT_PUBLIC_HELIUS_RPC_URL ? "Helius devnet" : "public devnet";
}

export function getConnection(): Connection {
  const url = process.env.NEXT_PUBLIC_HELIUS_RPC_URL || clusterApiUrl("devnet");
  return new Connection(url, "confirmed");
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
  // Mock fallback: with no program ids set, only the slot is read.
  const [pmAmmProgram, registry] = await Promise.all([
    programStatus(process.env.NEXT_PUBLIC_PMAMM_PROGRAM_ID),
    programStatus(process.env.NEXT_PUBLIC_PROGRAM_ID),
  ]);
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
  // TODO: decode the account with the pm-AMM IDL to read reserves and the live YES price.
  return { address, lamports: info.lamports, dataBytes: info.data.length, owner: info.owner.toBase58() };
}

export function explorerUrl(address: string): string {
  return `https://explorer.solana.com/address/${address}?cluster=devnet`;
}
