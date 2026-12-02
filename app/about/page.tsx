import type { Metadata } from "next";
import Link from "next/link";
import { Entrance } from "@/components/entrance";
import { CopyValue } from "@/components/result-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/state-blocks";
import { PMAMM_PROGRAM_ID, REGISTRY_PROGRAM_ID, SOURCE_URL } from "@/lib/config";
import { explorerUrl } from "@/lib/explorer";
import type { ChainPulse } from "@/lib/solana";

export const metadata: Metadata = { title: "Method: how Hyetra prices and settles rain" };
export const revalidate = 60;

const pieces = [
  {
    title: "Open-Meteo ensemble",
    line: "51 forecast runs set the opening price.",
    body: "For your coordinates Hyetra pulls 51 ECMWF IFS ensemble runs of hourly precipitation and sums each run over your local day. The share of runs above your threshold is the probability. No API key, no fixture.",
  },
  {
    title: "pm-AMM by PREDICT",
    line: "That price opens a binary pm-AMM market on Solana devnet.",
    body: "That probability becomes the seed price of a binary pm-AMM market, opened and bought through @pm-amm/sdk on Solana devnet by the server-held demo signer (lib/adapter-real.ts). The dynamic pm-AMM shrinks liquidity as L0 times the square root of time left, which is how a fixed-date forecast behaves: uncertainty narrows toward the day, and LP loss stays at a steady rate instead of spiking at the end.",
  },
  {
    title: "Solana",
    line: "A market per venue per day only works when opening one costs a fraction of a cent.",
    body: "A 5 USDC hedge cannot carry a 3 USDC fee. Opens and trades run on devnet today; the resolver that settles on chain is the next piece.",
  },
  {
    title: "Helius RPC",
    line: "Each buy carries a Helius priority fee estimate when a Helius endpoint is set.",
    body: "Every server read and every demo signer transaction goes through a Helius devnet endpoint when one is configured. Before each buy, lib/helius.ts asks Helius for a priority fee estimate and the buy carries that compute unit price; the result page prints the number.",
  },
];

export default async function AboutPage() {
  let pulse: ChainPulse | null = null;
  try {
    // Loaded lazily so the page renders even if web3.js cannot load in the function.
    const { getChainPulse } = await import("@/lib/solana");
    pulse = await getChainPulse();
  } catch (e) {
    console.warn("[core] chain_pulse_failed", e instanceof Error ? e.message : "unknown");
    pulse = null;
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
      <Entrance className="max-w-4xl">
        <h1 className="text-4xl leading-tight sm:text-display">Forecast in, price out, rain settles it.</h1>
        <p className="mt-6 text-lg leading-relaxed">
          Hyetra has three parts: a weather ensemble that sets the opening price, a market maker built for outcomes that end on a fixed date, and an observation that
          closes the market.
        </p>
      </Entrance>

      <div className="mt-16 grid gap-8 md:grid-cols-2">
        {pieces.map((p) => (
          <Card key={p.title}>
            <CardHeader>
              <CardTitle className="text-2xl">{p.title}</CardTitle>
            </CardHeader>
            <CardContent className="leading-relaxed">
              <p className="text-base">{p.line}</p>
              <details className="hyetra-fold mt-4">
                <summary>How it works</summary>
                <p className="mt-3 text-muted-foreground">{p.body}</p>
              </details>
            </CardContent>
          </Card>
        ))}
      </div>

      <section className="mt-24 flex flex-col gap-12 lg:flex-row">
        <div className="lg:w-1/2">
          <h2 className="text-3xl leading-tight sm:text-4xl">Why the pm-AMM and not LMSR</h2>
          <p className="mt-6 leading-relaxed">LMSR and constant product bleed LPs as the date gets close. The pm-AMM was designed not to.</p>
          <details className="hyetra-fold mt-4 leading-relaxed">
            <summary>The argument in three steps</summary>
            <div className="mt-4 space-y-4 text-muted-foreground">
              <p>
                The Paradigm paper models the outcome probability as a Gaussian diffusion that resolves at a known time. A rain total for one day at one place is
                that process: forecasts sharpen as the day approaches and the answer is known after midnight.
              </p>
              <p>
                With static liquidity, the last days before the event carry most of the arbitrage loss. Scaling liquidity by the square root of time left keeps
                expected LP loss uniform over the life of the market, so a liquidity provider can price the risk of backing small venue markets.
              </p>
              <p>Hyetra computes quotes with the same invariant client side, so the organizer sees cost, average fill and price impact before buying.</p>
            </div>
          </details>
        </div>
        <div className="lg:w-1/2">
          <h2 className="text-3xl leading-tight sm:text-4xl">What we trust, out loud</h2>
          <p className="mt-6 leading-relaxed">Settlement is trust based and keyed to one authority. Until the resolver ships, settled outcomes are sample records.</p>
          <details className="hyetra-fold mt-4 leading-relaxed">
            <summary>The trust list and the services this app calls</summary>
            <ul className="mt-4 list-disc space-y-3 pl-5 text-muted-foreground">
              <li>Settlement is trust based: pm-AMM resolution is set by a central authority, with no oracle. The planned resolver reads Open-Meteo and calls resolveMarket with that key; every settlement page links the raw Open-Meteo response.</li>
              <li>The ensemble cell is about 25 km across. Price and settlement read the same cell, so the basis risk is visible, not hidden.</li>
              <li>Hyetra is a market, not an insurance policy. Someone has to take the NO side.</li>
              <li>Open-Meteo: geocoding, the ensemble forecast and the observed rainfall (browser and server, keyless).</li>
              <li>Solana devnet RPC: the public endpoint, or Helius when the server has a key.</li>
              <li>Helius: getPriorityFeeEstimate before each buy, server only.</li>
              <li>pm-AMM faucet: devnet mUSDC for the demo signer, server only.</li>
            </ul>
          </details>
        </div>
      </section>

      <section id="security" className="mt-24 scroll-mt-24">
        <h2 className="text-3xl leading-tight sm:text-4xl">Security</h2>
        <p className="mt-6 text-lg leading-relaxed">
          Wallet: connect only, never asked to sign. Devnet transactions are signed by a server-held demo signer.
        </p>
        <dl className="mt-8 max-w-3xl space-y-4 text-sm">
          <div>
            <dt className="font-semibold">Chain</dt>
            <dd className="mt-1">Solana devnet</dd>
          </div>
          <div>
            <dt className="sr-only">pm-AMM program</dt>
            <dd>
              <CopyValue label="pm-AMM program" value={PMAMM_PROGRAM_ID} href={explorerUrl(PMAMM_PROGRAM_ID)} />
            </dd>
          </div>
          <div>
            <dt className="sr-only">Registry program</dt>
            <dd>
              {REGISTRY_PROGRAM_ID ? (
                <CopyValue label="Registry program" value={REGISTRY_PROGRAM_ID} href={explorerUrl(REGISTRY_PROGRAM_ID)} />
              ) : (
                <span>
                  <span className="font-semibold">Registry program:</span> not deployed yet
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Source</dt>
            <dd className="mt-1">
              <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center break-all underline decoration-primary decoration-2 underline-offset-4">
                {SOURCE_URL}
              </a>
            </dd>
          </div>
        </dl>
      </section>

      {pulse ? (
        <section className="mt-24 bg-primary p-8 text-primary-foreground sm:p-12">
          <h2 className="text-2xl sm:text-3xl">Devnet, read just now</h2>
          <p className="mt-4 break-words leading-relaxed">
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
          className="mt-24"
          title="No devnet reading this minute."
          body="The live devnet read came back empty this time; the page tries again every minute. The forecast and the hedge flow do not depend on it."
          href="/hedge/venue"
          cta="Price a hedge for your venue"
        />
      )}
    </div>
  );
}
