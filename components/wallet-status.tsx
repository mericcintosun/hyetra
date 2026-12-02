"use client";

import { useEffect, useState } from "react";
import { WalletReadyState, type WalletName } from "@solana/wallet-adapter-base";
import { useWallet } from "@solana/wallet-adapter-react";
import { Button } from "@/components/ui/button";
import { deriveWalletState, type TxPhase, type WalletState } from "@/lib/wallet-state";
import { cn } from "@/lib/utils";

const short = (s: string) => (s.length > 12 ? `${s.slice(0, 4)}...${s.slice(-4)}` : s);

/** Wallet Standard chains of the connected wallet, read by duck typing (StandardWalletAdapter.wallet.chains). */
function chainsOf(adapter: unknown): readonly string[] | null {
  const std = (adapter as { wallet?: { chains?: unknown } } | null | undefined)?.wallet;
  const chains = std?.chains;
  return Array.isArray(chains) ? chains.filter((c): c is string => typeof c === "string") : null;
}

export interface WalletStatusProps {
  /** Lifecycle of the last open, buy or claim. */
  txPhase: TxPhase;
  /** Which signer runs the action in this build: the devnet demo signer, or the fake adapter. */
  signerLabel: "Devnet demo signer" | "Sample data";
  signature?: string | null;
  explorerUrl?: string | null;
  /** Our own hint from the server ({ error, hint }), shown under tx-failed. */
  errorHint?: string;
  onRetry?: () => void;
  className?: string;
}

/**
 * The wallet and transaction state machine on screen: one branch per WalletState.
 * Signing is done by the devnet demo signer in this build; a connected wallet is
 * shown as the organizer identity and is never asked to sign.
 */
export function WalletStatus({ txPhase, signerLabel, signature, explorerUrl, errorHint, onRetry, className }: WalletStatusProps) {
  const { wallets, wallet, publicKey, connecting, connected, select, connect, disconnect } = useWallet();
  const [pending, setPending] = useState<WalletName | null>(null);
  const [switchHelp, setSwitchHelp] = useState(false);
  const [connectError, setConnectError] = useState("");

  // select() then connect() once the provider holds the chosen adapter (autoConnect is off).
  // Click-only gate: `pending` is set in exactly one place, start(), which runs from the
  // "Connect <wallet>" button's onClick. It starts as null, so this effect never connects on
  // mount, and a wallet name the adapter restored from localStorage sets `wallet` but not
  // `pending`, so a restored selection never connects either. It is cleared before connect().
  useEffect(() => {
    if (!pending || wallet?.adapter.name !== pending || connected || connecting) return;
    setPending(null);
    connect().catch(() => setConnectError("The wallet did not connect. Nothing was charged; the demo signer still works."));
  }, [pending, wallet, connected, connecting, connect]);

  const state: WalletState = deriveWalletState({ connecting: connecting || pending !== null, connected, chains: chainsOf(wallet?.adapter), txPhase });
  const installed = wallets.filter((w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable);
  const who = publicKey ? short(publicKey.toBase58()) : null;

  function start(name: WalletName) {
    setConnectError("");
    setSwitchHelp(false);
    setPending(name);
    select(name);
  }

  const connectButtons = (
    <div className="mt-3 flex flex-wrap gap-2">
      {installed.length === 0 ? (
        <span className="text-sm text-muted-foreground">No Solana wallet found in this browser. None is needed for the demo.</span>
      ) : (
        installed.map((w) => (
          <Button key={w.adapter.name} size="sm" variant="secondary" onClick={() => start(w.adapter.name)}>
            Connect {w.adapter.name}
          </Button>
        ))
      )}
    </div>
  );

  const identity = who ? <span className="font-semibold">Organizer wallet {who}</span> : null;

  let body: React.ReactNode = null;
  switch (state) {
    case "disconnected":
      body = (
        <>
          <p>
            Connecting a wallet is optional.{" "}
            {signerLabel === "Devnet demo signer" ? "The devnet demo signer signs every step, so the demo works without one." : "Nothing here asks your wallet to sign."}
          </p>
          {switchHelp && (
            <p className="mt-2">
              Wallet disconnected. In your wallet settings, pick Solana devnet (Phantom: Settings, Developer settings, Testnet mode. Solflare: Settings, Network, Devnet), then
              reconnect below.
            </p>
          )}
          {connectButtons}
          {connectError && <p className="mt-2 text-bad">{connectError}</p>}
        </>
      );
      break;
    case "connecting":
      body = (
        <>
          <p>Waiting for your wallet to approve the connection.</p>
          <Button size="sm" variant="secondary" className="mt-3" disabled>
            Connecting...
          </Button>
        </>
      );
      break;
    case "wrong-network":
      body = (
        <>
          <p>
            {identity} is not set to Solana devnet. Hyetra markets live on devnet in this build.
          </p>
          <Button
            size="sm"
            className="mt-3"
            onClick={() => {
              setSwitchHelp(true);
              disconnect().catch(() => undefined);
            }}
          >
            Switch to devnet
          </Button>
          <p className="mt-2 text-muted-foreground">A website cannot switch your wallet network for you. This disconnects, then shows where the setting is.</p>
        </>
      );
      break;
    case "idle":
      body = (
        <>
          <p>
            {identity} is shown as the organizer. {signerLabel === "Devnet demo signer" ? "Signing is done by the devnet demo signer; your wallet is not asked to sign." : "Your wallet is not asked to sign."}
          </p>
          <Button size="sm" variant="ghost" className="mt-2" onClick={() => disconnect().catch(() => undefined)}>
            Disconnect
          </Button>
        </>
      );
      break;
    case "tx-pending":
      body = <p>{signerLabel === "Devnet demo signer" ? "Sending to Solana devnet with the devnet demo signer. Keep this tab open." : "Running on sample data, no transaction is sent."}</p>;
      break;
    case "tx-confirmed":
      body = signature ? (
        <p className="break-all">
          Confirmed on devnet. Signature{" "}
          {explorerUrl ? (
            <a href={explorerUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline decoration-primary decoration-2 underline-offset-4">
              {short(signature)}
            </a>
          ) : (
            <span className="font-semibold">{short(signature)}</span>
          )}
          .
        </p>
      ) : (
        <p>Done. Simulated: no signature, because this ran on sample data.</p>
      );
      break;
    case "tx-rejected":
      body = (
        <>
          <p>You closed the wallet prompt, so nothing was signed and nothing was charged.</p>
          {onRetry && (
            <Button size="sm" className="mt-3" onClick={onRetry}>
              Try again
            </Button>
          )}
        </>
      );
      break;
    case "tx-failed":
      body = (
        <>
          <p>The network or the program rejected it. {errorHint}</p>
          {onRetry && (
            <Button size="sm" className="mt-3" onClick={onRetry}>
              Retry the same attempt
            </Button>
          )}
        </>
      );
      break;
  }

  return (
    <div className={cn("rounded-none bg-surface p-4 text-sm leading-relaxed text-foreground", className)} data-wallet-state={state} aria-live="polite">
      {/* The page header already says once whether this is sample data; the box just names itself. */}
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">{signerLabel === "Devnet demo signer" ? signerLabel : "Wallet"}</p>
      <div className="mt-2">{body}</div>
    </div>
  );
}
