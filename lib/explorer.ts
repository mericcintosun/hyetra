// Pure helpers for explorer links and the RPC label. No Solana package is imported
// here, so pages that only need a link never load @solana/web3.js or spl-token into
// the serverless function (see lib/solana.ts for the chain reads, loaded lazily).
import { EXPLORER_CLUSTER, RPC_LABEL } from "@/lib/config";

export function rpcLabel(): "Helius devnet" | "public devnet" {
  return RPC_LABEL;
}

const clusterQuery = () => (EXPLORER_CLUSTER === "mainnet-beta" ? "" : `?cluster=${encodeURIComponent(EXPLORER_CLUSTER)}`);

export function explorerUrl(address: string): string {
  return `https://explorer.solana.com/address/${address}${clusterQuery()}`;
}

export function explorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}${clusterQuery()}`;
}
