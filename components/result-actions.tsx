"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { claimWinnings } from "@/lib/pmamm";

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

/** Claim for the winning side. The balance animates from the adapter result. */
export function ClaimPanel({ marketAddress, payout, startBalance }: { marketAddress: string | null; payout: number; startBalance: number }) {
  const [balance, setBalance] = useState(startBalance);
  const [state, setState] = useState<"idle" | "claiming" | "done">("idle");
  const [note, setNote] = useState("");

  async function claim() {
    setState("claiming");
    const r = await claimWinnings(marketAddress);
    setBalance(startBalance + payout);
    setNote(r.note);
    setState("done");
  }

  return (
    <div className="bg-primary p-6 text-primary-foreground sm:p-8">
      <p className="text-sm font-semibold">Organizer wallet, devnet USDC</p>
      <p className="mt-2 font-display text-4xl">{balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Button variant="secondary" disabled={state !== "idle"} onClick={claim}>
          {state === "idle" ? `Claim ${payout.toLocaleString("en-US")} USDC` : state === "claiming" ? "Claiming..." : "Claimed"}
        </Button>
        {note && <span className="text-sm">{note}</span>}
      </div>
    </div>
  );
}
