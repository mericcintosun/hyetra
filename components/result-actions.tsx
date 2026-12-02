"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { WalletSlot as WalletStatus } from "@/components/wallet-slot";
import { ApiCallError, attemptKey, clearAttemptKey, postJson } from "@/lib/api";
import type { ErrorCode } from "@/lib/errors";
import type { AdapterResult } from "@/lib/types";
import { cn } from "@/lib/utils";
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

const shortValue = (s: string) => (s.length > 14 ? `${s.slice(0, 6)}...${s.slice(-6)}` : s);

/**
 * A long string (market address, signature, program id, URL) that stays inside a
 * 360 px screen: truncated on small screens with the full value in `title`, full and
 * break-all from md up, plus a copy button and an optional explorer link (new tab).
 */
export function CopyValue({ label, value, href, linkLabel = "Explorer", className }: { label: string; value: string; href?: string; linkLabel?: string; className?: string }) {
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied("copied");
    } catch {
      setCopied("failed");
    }
  }
  return (
    <div className={cn("flex min-w-0 max-w-full flex-wrap items-center gap-x-3 gap-y-1 text-sm", className)}>
      <span className="font-semibold">{label}:</span>
      <span title={value} className="min-w-0 max-w-full break-all">
        <span className="md:hidden">{shortValue(value)}</span>
        <span className="hidden md:inline">{value}</span>
      </span>
      <Button type="button" size="sm" variant="ghost" className="min-h-11 px-2 underline decoration-primary decoration-2 underline-offset-4" onClick={copy} aria-label={`Copy ${label}`}>
        {copied === "copied" ? "Copied" : copied === "failed" ? "Copy failed" : "Copy"}
      </Button>
      {href && (
        <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold underline decoration-primary decoration-2 underline-offset-4">
          {linkLabel}
        </a>
      )}
    </div>
  );
}

/** The Helius line under the step 5 buy. The text comes from priorityFeeLine() in lib/helius.ts on the server. */
export function PriorityFeeLine({ text, helius }: { text: string; helius: boolean }) {
  return (
    <p className="text-sm" data-rpc={helius ? "helius" : "public"}>
      <span className={cn("mr-2 inline-block px-2 py-0.5 text-xs font-bold", helius ? "bg-primary text-primary-foreground" : "bg-deep text-foreground")}>RPC</span>
      {text}
    </p>
  );
}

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
  /** "Devnet demo signer balance" when read from chain, "Example organizer balance" otherwise. */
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
        setLabel(`Simulated: ${balanceLabel === "Example organizer balance" ? "example balance" : "the payout is added on screen, not on chain"}`);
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
