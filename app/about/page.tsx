import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/state-blocks";
import { getChainPulse, type ChainPulse } from "@/lib/solana";

export const metadata: Metadata = { title: "Method: how Hyetra prices and settles rain" };
export const revalidate = 60;

const pieces = [
  {
    title: "Open-Meteo ensemble",
    body: "For your coordinates Hyetra pulls 51 ECMWF IFS ensemble runs of hourly precipitation and sums each run over your local day. The share of runs above your threshold is the probability. No API key, no fixture.",
  },
  {
    title: "pm-AMM by PREDICT",
    body: "That probability becomes the seed price of a binary pm-AMM market, opened and bought through @pm-amm/sdk on Solana devnet by the server-held demo signer (lib/adapter-real.ts). The dynamic pm-AMM shrinks liquidity as L0 times the square root of time left, which is how a fixed-date forecast behaves: uncertainty narrows toward the day, and LP loss stays at a steady rate instead of spiking at the end.",
  },
  {
    title: "Solana",
    body: "One market per venue per day only makes sense when opening it costs a fraction of a cent. A 5 USDC hedge cannot carry a 3 USDC fee. Opens and trades run on devnet today. Settlement still reads seed data in this build; the resolver that settles on chain is the next piece.",
  },
  {
    title: "Helius RPC",
    body: "Every server read and every demo signer transaction goes through a Helius devnet endpoint when one is configured. Before each buy, lib/helius.ts asks Helius for a priority fee estimate and the buy carries that compute unit price; the result page prints the number.",
  },
];

export default async function AboutPage() {
  let pulse: ChainPulse | null = null;
  try {
    pulse = await getChainPulse();
  } catch {
    pulse = null;
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
      <div className="hyetra-enter max-w-4xl">
        <h1 className="text-4xl leading-tight sm:text-6xl">Forecast in, price out, rain settles it.</h1>
        <p className="mt-6 max-w-[68ch] text-lg leading-relaxed">
          Hyetra is a small machine with three parts: a weather ensemble that sets the opening price, an automated market maker built for outcomes that end on a
          fixed date, and an observation that closes the market.
        </p>
      </div>

      <div className="mt-14 grid gap-6 md:grid-cols-2">
        {pieces.map((p) => (
          <Card key={p.title}>
            <CardHeader><CardTitle className="text-2xl">{p.title}</CardTitle></CardHeader>
            <CardContent className="max-w-[65ch] leading-relaxed">{p.body}</CardContent>
          </Card>
        ))}
      </div>

      <section className="mt-20 flex flex-col gap-10 lg:flex-row">
        <div className="lg:w-1/2">
          <h2 className="text-3xl leading-tight sm:text-4xl">Why the pm-AMM and not LMSR</h2>
          <details className="mt-6 max-w-[68ch] leading-relaxed">
            <summary className="cursor-pointer font-semibold">LMSR and constant product bleed LPs as the date gets close. The pm-AMM was designed not to.</summary>
            <div className="mt-4 space-y-4 text-muted-foreground">
              <p>
                The Paradigm paper models the outcome probability as a Gaussian diffusion that resolves at a known time. A rain total for one day at one place is
                that process: forecasts sharpen as the day approaches and the answer is known after midnight.
              </p>
              <p>
                With static liquidity, the last days before the event carry most of the arbitrage loss. Scaling liquidity by the square root of time left keeps
                expected LP loss uniform over the life of the market, so a liquidity provider can price the risk of backing small venue markets.
              </p>
              <p>Hyetra computes quotes with the same invariant client side, so the organizer sees cost, average fill and price impact before signing.</p>
            </div>
          </details>
        </div>
        <div className="lg:w-1/2">
          <h2 className="text-3xl leading-tight sm:text-4xl">What we trust, out loud</h2>
          <ul className="mt-6 max-w-[68ch] list-disc space-y-3 pl-5 leading-relaxed">
            <li>Settlement is trust based: pm-AMM resolution is set by a central authority, with no oracle. The planned resolver reads Open-Meteo and calls resolveMarket with that key; in this build the outcome is seed data, and every settlement page links the raw response.</li>
            <li>The ensemble cell is about 25 km across. Price and settlement read the same cell, so the basis risk is visible, not hidden.</li>
            <li>Hyetra is a market, not an insurance policy. Someone has to take the NO side.</li>
          </ul>
          <h3 className="mt-10 font-display text-xl">Services this app calls</h3>
          <ul className="mt-4 max-w-[68ch] list-disc space-y-2 pl-5 leading-relaxed">
            <li>Open-Meteo: geocoding, the ensemble forecast and the observed rainfall (browser and server, keyless).</li>
            <li>Solana devnet RPC: the public endpoint, or Helius when the server has a key.</li>
            <li>Helius: getPriorityFeeEstimate before each buy, server only.</li>
            <li>pm-AMM faucet: devnet mUSDC for the demo signer, server only.</li>
          </ul>
        </div>
      </section>

      {pulse ? (
      <section className="mt-20 bg-primary p-8 text-primary-foreground sm:p-12">
        <h2 className="text-2xl sm:text-3xl">Devnet, read just now</h2>
        <p className="mt-4 max-w-[68ch] break-words leading-relaxed">
          {`Through ${pulse.rpc} the cluster is at slot ${pulse.slot.toLocaleString("en-US")}. ${
                pulse.pmAmmProgram
                  ? `The pm-AMM program ${pulse.pmAmmProgram.id} ${pulse.pmAmmProgram.executable ? "is deployed and executable" : "was not found as an executable account"}.`
                  : "Set NEXT_PUBLIC_PMAMM_PROGRAM_ID to check the pm-AMM program as well."
              } ${
                pulse.registry
                  ? `The Hyetra settlement registry ${pulse.registry.id} ${pulse.registry.executable ? "is deployed" : "was not found"}.`
                  : "The Hyetra settlement registry has not been deployed yet."
              }`}
        </p>
        <Button asChild variant="secondary" className="mt-8">
          <Link href="/hedge/venue">Price a hedge for your venue</Link>
        </Button>
      </section>
      ) : (
        <EmptyState
          className="mt-20"
          title="No devnet reading this minute."
          body="The live devnet read came back empty this time; the page tries again every minute. The forecast and the hedge flow do not depend on it."
          href="/hedge/venue"
          cta="Price a hedge for your venue"
        />
      )}
    </div>
  );
}
