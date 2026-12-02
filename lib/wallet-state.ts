// The wallet and transaction state machine for the open, buy and claim buttons.
// Pure and browser-safe: no env, no wallet-adapter import, unit-tested in
// tests/core.test.ts. components/wallet-status.tsx renders one branch per state.

export type WalletState =
  | "disconnected"
  | "connecting"
  | "wrong-network"
  | "idle"
  | "tx-pending"
  | "tx-confirmed"
  | "tx-rejected"
  | "tx-failed";

export const WALLET_STATES: readonly WalletState[] = [
  "disconnected",
  "connecting",
  "wrong-network",
  "idle",
  "tx-pending",
  "tx-confirmed",
  "tx-rejected",
  "tx-failed",
];

/** Lifecycle of the last action (open plus buy, or claim). "none" before the first click. */
export type TxPhase = "none" | "pending" | "confirmed" | "rejected" | "failed";

/** The chain this build talks to, as a Wallet Standard chain id. */
export const DEVNET_CHAIN = "solana:devnet";

/** Public devnet RPC for the browser ConnectionProvider. Holds no key. */
export const PUBLIC_DEVNET_ENDPOINT = "https://api.devnet.solana.com";

/** False only when the wallet lists chains and none of them is solana:devnet. */
export function networkOk(chains: readonly string[] | null | undefined): boolean {
  if (!chains || chains.length === 0) return true;
  return chains.includes(DEVNET_CHAIN);
}

export interface WalletInputs {
  connecting: boolean;
  connected: boolean;
  chains: readonly string[] | null | undefined;
  txPhase: TxPhase;
}

/**
 * One state from the wallet flags and the action lifecycle. The action lifecycle
 * wins while it has something to say, because the devnet demo signer can run an
 * action with no wallet connected at all.
 */
export function deriveWalletState({ connecting, connected, chains, txPhase }: WalletInputs): WalletState {
  switch (txPhase) {
    case "pending":
      return "tx-pending";
    case "confirmed":
      return "tx-confirmed";
    case "rejected":
      return "tx-rejected";
    case "failed":
      return "tx-failed";
    case "none":
      break;
  }
  if (connecting) return "connecting";
  if (!connected) return "disconnected";
  if (!networkOk(chains)) return "wrong-network";
  return "idle";
}

const REJECT_NAMES = new Set(["WalletSignTransactionError", "WalletSignMessageError", "WalletWindowClosedError", "WalletSendTransactionError"]);
const REJECT_TEXT = /user rejected|rejected the request|user denied|declined|cancell?ed by user|window closed|closed the wallet/i;

/** tx-rejected when the visitor closed or refused the wallet prompt, tx-failed for anything else. */
export function classifyTxError(e: unknown): "tx-rejected" | "tx-failed" {
  if (e && typeof e === "object") {
    const name = (e as { name?: unknown }).name;
    const message = (e as { message?: unknown }).message;
    const code = (e as { code?: unknown }).code;
    if (typeof name === "string" && REJECT_NAMES.has(name)) return "tx-rejected";
    if (typeof message === "string" && REJECT_TEXT.test(message)) return "tx-rejected";
    // EIP-1193 style code some wallets reuse for "user rejected".
    if (code === 4001) return "tx-rejected";
  }
  if (typeof e === "string" && REJECT_TEXT.test(e)) return "tx-rejected";
  return "tx-failed";
}

/** TxPhase for a caught error, through classifyTxError. */
export function phaseForError(e: unknown): TxPhase {
  return classifyTxError(e) === "tx-rejected" ? "rejected" : "failed";
}
