// On-chain traction counter for the demo signer, as plain JSON-RPC (no web3.js).
//
// Every pm-AMM market this app opens, and every buy it places, is signed by the devnet
// demo signer (DEMO_SIGNER_SECRET_KEY). Counting that signer's confirmed transactions with
// getSignaturesForAddress is therefore a real, read-only measure of what the app did on
// chain. It counts all of the signer's transactions (market opens, buys, and token account
// setup), not decoded pm-AMM volume; the proof line says exactly that.
import { DEMO_SIGNER_SECRET_KEY } from "@/lib/config";
import { rpc } from "@/lib/chain-pulse";
import { CoreError } from "@/lib/errors";

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function base58(bytes: Uint8Array): string {
  let n = 0n;
  for (const b of bytes) n = n * 256n + BigInt(b);
  let out = "";
  while (n > 0n) {
    out = ALPHABET[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (const b of bytes) {
    if (b !== 0) break;
    out = "1" + out;
  }
  return out;
}

/** The signer's public key: a Solana secret key is 64 bytes, the last 32 are the public key. */
export function demoSignerAddress(secret: string | undefined = DEMO_SIGNER_SECRET_KEY): string | null {
  if (!secret) return null;
  let arr: unknown;
  try {
    arr = JSON.parse(secret);
  } catch {
    throw new CoreError("not_configured", "DEMO_SIGNER_SECRET_KEY is not a JSON array of 64 numbers.");
  }
  if (!Array.isArray(arr) || arr.length !== 64 || !arr.every((x) => Number.isInteger(x) && x >= 0 && x <= 255)) {
    throw new CoreError("not_configured", "DEMO_SIGNER_SECRET_KEY is not a JSON array of 64 numbers.");
  }
  return base58(Uint8Array.from(arr.slice(32) as number[]));
}

export interface SignerTraction {
  address: string;
  /** Confirmed transactions that succeeded, newest 1000 at most. */
  succeeded: number;
  failed: number;
  /** True when the 1000 limit was reached, so the count is a floor. */
  capped: boolean;
  latestBlockTime: number | null;
}

const LIMIT = 1000;

export async function getSignerTraction(): Promise<SignerTraction | null> {
  const address = demoSignerAddress();
  if (!address) return null;
  const sigs = await rpc<Array<{ err: unknown; blockTime?: number | null }>>("getSignaturesForAddress", [
    address,
    { limit: LIMIT, commitment: "confirmed" },
  ]);
  if (!Array.isArray(sigs)) throw new CoreError("parse_failure", "getSignaturesForAddress did not return a list.");
  const failed = sigs.filter((s) => s.err != null).length;
  return {
    address,
    succeeded: sigs.length - failed,
    failed,
    capped: sigs.length >= LIMIT,
    latestBlockTime: sigs[0]?.blockTime ?? null,
  };
}
