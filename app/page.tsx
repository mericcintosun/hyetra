import Link from "next/link";
import { Entrance } from "@/components/entrance";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RainGaugeStage } from "@/components/rain-gauge-stage";
import { SceneSlot } from "@/components/scene-slot";
import { EmptyState } from "@/components/state-blocks";
import { getAdapter } from "@/lib/adapter";
import { GAP_ALERT, modelGap } from "@/lib/data";
import { FLOW_STEPS } from "@/lib/flow";

const pct = (p: number) => `${Math.round(p * 100)}%`;
const fmtDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default async function Home() {
  const all = await getAdapter().listMarkets();
  const openMarkets = all.filter((m) => m.status === "open");
  const lastSettled = all.find((m) => m.status !== "open");
  const totalVolume = openMarkets.reduce((a, m) => a + m.volumeUsdc, 0);
  const lead = openMarkets[0];
  const firstStep = FLOW_STEPS[0];

  return (
    <>
      {/* L7 diagonal: headline on the white ground, the live gauge on a chartreuse layer cut by clip-path. Below lg the halves stack. */}
      <section className="relative isolate overflow-hidden">
        <div aria-hidden className="hyetra-split absolute inset-0 -z-10 hidden bg-primary lg:block" />
        <div className="mx-auto max-w-7xl lg:flex lg:min-h-[calc(100svh-4rem)] lg:items-center">
          <Entrance className="px-5 pb-14 pt-14 sm:px-8 lg:w-[46%] lg:shrink-0 lg:py-24 lg:pr-12">
            <h1 className="text-[2.75rem] leading-[1.02] sm:text-6xl lg:text-poster">Rain on your date? Get paid for it.</h1>
            <p className="mt-8 text-xl leading-snug">
              Open-air event organizers get a rain hedge: the price comes from the weather forecast, the payout from observed rainfall.
            </p>
            {lead && (
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                In {lead.city.split(",")[0]}, {lead.membersAbove} of {lead.members} forecast runs say more than {lead.thresholdMm} mm, so that market opened at{" "}
                {pct(lead.membersAbove / lead.members)}.
              </p>
            )}
            <div className="mt-10">
              <Button asChild size="lg">
                <Link href={`/hedge/${FLOW_STEPS[0].slug}`}>Price my rain hedge</Link>
              </Button>
            </div>
            <p className="mt-5 text-sm text-muted-foreground">Four short steps, starting with the {firstStep.label.toLowerCase()}. Your wallet is never asked to sign.</p>
          </Entrance>
          <div className="hyetra-stack-cut bg-primary px-5 pb-14 pt-16 sm:px-8 lg:flex-1 lg:bg-transparent lg:py-16 lg:pl-24">
            <RainGaugeStage markets={openMarkets} />
          </div>
        </div>
      </section>

      {/* The problem: one sentence, a visual, the detail folded. */}
      <section className="mx-auto mt-32 max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col gap-12 lg:flex-row lg:items-center">
          <div className="lg:w-1/2">
            <h2 className="text-4xl leading-tight sm:text-5xl">A tent costs money. So does a wet wedding.</h2>
            <p className="mt-6 text-lg leading-relaxed">Nobody sells cover for one garden on one date, so small organizers carry the weather risk alone.</p>
            <details className="hyetra-fold mt-6 text-base leading-relaxed">
              <summary>Why nobody sells it</summary>
              <div className="mt-4 space-y-4 text-muted-foreground">
                <p>
                  Event cancellation cover is rarely sold close to the date, and parametric rain policies go through brokers and
                  insurers who set the price behind closed doors. A 140 guest garden wedding a week out is not their customer.
                </p>
                <p>
                  Weather prediction markets exist, but the platform chooses the cities and the stations. Nobody lists a market for a
                  vineyard terrace outside Göreme. Hyetra lets that organizer open the market themselves, for their own grid cell and date.
                </p>
              </div>
            </details>
          </div>
          <div className="lg:w-1/2">
            <SceneSlot n={2} alt="An organizer holding a phone under the edge of a white tent while a rain cloud gathers over rows of empty chairs" width={800} height={760} />
          </div>
        </div>
      </section>

      {/* The flow, one card per step route. */}
      <section className="mx-auto mt-32 max-w-7xl px-5 sm:px-8">
        <h2 className="max-w-3xl text-4xl leading-tight sm:text-5xl">Four answers and you are covered.</h2>
        <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {FLOW_STEPS.map((s, i) => (
            <li key={s.slug}>
              <Link href={`/hedge/${s.slug}`} className="group block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                <Card className="h-full transition-colors group-hover:bg-primary">
                  <CardHeader>
                    <CardTitle className="text-2xl">
                      <span className="sr-only">Step {i + 1}: </span>
                      {s.label}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm leading-relaxed">{s.summary}</CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {/* Open markets: one sentence, the list folded. */}
      <section id="markets" className="mx-auto mt-32 max-w-7xl scroll-mt-24 px-5 sm:px-8">
        <h2 className="text-4xl leading-tight sm:text-5xl">Open markets</h2>
        {openMarkets.length === 0 ? (
          <EmptyState
            className="mt-10"
            title="No open markets right now."
            body="No venue has an open market at the moment. Price a hedge for yours and it becomes the first one on this list."
            href="/hedge/venue"
            cta="Price a hedge"
          />
        ) : (
          <>
            <p className="mt-6 text-lg leading-relaxed">
              {openMarkets.length} venues are open with {totalVolume.toLocaleString("en-US")} USDC traded in the seed records; the market board counts their forecast
              runs again live.
            </p>
            <div className="mt-6">
              <Button asChild variant="outline">
                <Link href="/hedge/board">Recount on the market board</Link>
              </Button>
            </div>
            <details className="hyetra-fold mt-8">
              <summary>Show the {openMarkets.length} open markets, model against price</summary>
              <ul className="mt-6 space-y-3">
                {openMarkets.map((m) => {
                  const gap = modelGap(m);
                  return (
                    <li key={m.id}>
                      <Link
                        href={`/result/${m.id}`}
                        className="flex flex-col gap-2 bg-surface p-5 hover:bg-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-center sm:gap-8"
                      >
                        <span className="min-w-0 sm:w-[38%]">
                          <span className="block font-display text-lg">{m.city}</span>
                          <span className="block text-sm text-muted-foreground">{m.event}</span>
                        </span>
                        <span className="text-sm sm:w-[40%]">
                          {fmtDate(m.date)}, over {m.thresholdMm} mm. Model {pct(m.modelNow)}, market <strong>{pct(m.marketPrice)}</strong>.
                        </span>
                        <span className="sm:ml-auto">
                          {Math.abs(gap) >= GAP_ALERT ? (
                            <Badge variant={gap > 0 ? "default" : "ink"}>{gap > 0 ? "Model says wetter" : "Model says drier"}</Badge>
                          ) : (
                            <Badge variant="secondary">In line</Badge>
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </details>
          </>
        )}
      </section>

      {/* Settlement: the observed total as one poster figure on a solid accent block. */}
      {lastSettled && (
        <section className="mx-auto mt-32 max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col gap-10 lg:flex-row lg:items-end">
            <div className="bg-primary p-8 text-primary-foreground sm:p-12 lg:w-1/2">
              <p className="font-display text-[clamp(4rem,11vw,7.5rem)] leading-[0.9] tracking-tight">
                {lastSettled.observedMm}
                <span className="text-[0.35em] tracking-normal"> mm</span>
              </p>
              <p className="mt-6 text-lg leading-snug">
                fell on {lastSettled.city} on {fmtDate(lastSettled.date)}, against a {lastSettled.thresholdMm} mm line.
              </p>
            </div>
            <div className="lg:w-1/2">
              <h2 className="text-4xl leading-tight sm:text-5xl">Settled by the rain that fell.</h2>
              <p className="mt-6 text-lg leading-relaxed">
                Every YES token on the {lastSettled.event.toLowerCase()} market redeemed for 1 USDC, and {lastSettled.organizer} got their{" "}
                {lastSettled.organizerLossUsdc} USDC back. Seed record: the rainfall is read live from Open-Meteo, the outcome is fixture data until the resolver ships.
              </p>
              <Button asChild variant="outline" className="mt-8">
                <Link href={`/result/${lastSettled.id}`}>See the settlement proof</Link>
              </Button>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
