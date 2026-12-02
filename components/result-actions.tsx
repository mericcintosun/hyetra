"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { WalletStatus } from "@/components/wallet-status";
import { ApiCallError, attemptKey, clearAttemptKey, postJson } from "@/lib/api";
import type { ErrorCode } from "@/lib/errors";
import type { AdapterResult } from "@/lib/types";
import { phaseForError, type TxPhase } from "@/lib/wallet-state";

function claimErrorLine(code: ErrorCode): string {
  switch (code) {
    case "invalid_input":
      return "This market id is not valid for a claim.";
    case "upstream_timeout":
      return "The claim did not answer in time. Nothing was charged. Try again.";
    case "upstream_error":
    case "parse_failure":
      return "The claim failed on the way. Try again in a minute.";
    case "not_configured":
      return "Claims are not configured on this deployment.";
  }
}

const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Share control for a result page: native share sheet when present, clipboard otherwise. */
export function ShareResult({ title }: { title: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  async function share() {
    const url = window.location.href;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("failed");
    }
  }
  return (
    <div className="flex items-center gap-4">
      <Button variant="outline" onClick={share}>Share this result</Button>
      {state === "copied" && <span className="text-sm">Link copied.</span>}
      {state === "failed" && <span className="text-sm text-bad">Could not share. Copy the address bar instead.</span>}
    </div>
  );
}

/**
 * Claim for the winning side. The label comes from the result's source: "devnet"
 * shows the real balance before and after, "sample" says simulated. The button is
 * disabled by state, and a retry reuses the same idempotency key.
 */
export function ClaimPanel({
  marketId,
  payout,
  startBalance,
  balanceLabel,
  adapterMode,
}: {
  marketId: string;
  payout: number;
  startBalance: number;
  /** "Devnet demo signer balance" when read from chain, "Sample data" otherwise. */
  balanceLabel: string;
  adapterMode: "fake" | "real";
}) {
  const [balance, setBalance] = useState(startBalance);
  const [label, setLabel] = useState(balanceLabel);
  const [state, setState] = useState<"idle" | "claiming" | "done">("idle");
  const [txPhase, setTxPhase] = useState<TxPhase>("none");
  const [result, setResult] = useState<AdapterResult | null>(null);
  const [note, setNote] = useState("");

  async function claim() {
    if (state !== "idle") return;
    setState("claiming");
    setTxPhase("pending");
    setNote("");
    try {
      const r = (await postJson<AdapterResult>(`/api/markets/${encodeURIComponent(marketId)}/claim`, { idempotencyKey: attemptKey("claim", marketId) })).data;
      clearAttemptKey("claim", marketId);
      setResult(r);
      if (r.source === "devnet" && typeof r.balanceAfter === "number") {
        setBalance(r.balanceAfter);
        setLabel("Devnet demo signer balance, read after the claim");
      } else {
        setBalance(startBalance + payout);
        setLabel(`Simulated: ${balanceLabel === "Sample data" ? "sample balance" : "the payout is added on screen, not on chain"}`);
      }
      setNote(r.source === "sample" && !/simulated/i.test(r.note) ? `Simulated. ${r.note}` : r.note);
      setTxPhase("confirmed");
      setState("done");
    } catch (e) {
      setNote(e instanceof ApiCallError ? claimErrorLine(e.code) : "Claim failed. Try again.");
      setTxPhase(phaseForError(e));
      setState("idle");
    }
  }

  return (
    <div className="bg-primary p-6 text-primary-foreground sm:p-8">
      <p className="text-sm font-semibold">{label}, USDC</p>
      <p className="mt-2 font-display text-4xl">{money(balance)}</p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Button variant="secondary" disabled={state !== "idle"} aria-busy={state === "claiming"} onClick={claim}>
          {state === "idle" ? `Claim ${payout.toLocaleString("en-US")} USDC` : state === "claiming" ? "Claiming..." : "Claimed"}
        </Button>
        {note && <span className="text-sm">{note}</span>}
      </div>
      <WalletStatus
        className="mt-6"
        txPhase={txPhase}
        signerLabel={adapterMode === "real" ? "Devnet demo signer" : "Sample data"}
        signature={result?.signature ?? null}
        explorerUrl={result?.explorerUrl ?? null}
        errorHint={note}
        onRetry={state === "idle" ? claim : undefined}
      />
    </div>
  );
}
