import Link from "next/link";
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

  return (
    <>
      {/* L7 diagonal: headline on the white ground, the live gauge on a chartreuse block cut by clip-path. */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="hyetra-diagonal absolute inset-y-0 right-0 hidden w-[58%] bg-primary lg:block" />
        <div className="relative mx-auto max-w-7xl lg:flex lg:min-h-[calc(100vh-4rem)] lg:items-center">
          <div className="hyetra-enter px-5 pb-16 pt-14 sm:px-8 lg:w-[44%] lg:py-24">
            <p className="text-sm font-bold uppercase tracking-[0.12em]">Hyetra, rain cover for outdoor event organizers</p>
            <h1 className="mt-5 text-[2.6rem] leading-[1.02] sm:text-6xl lg:text-[4.6rem]">Rain on your date? Get paid for it.</h1>
            <p className="mt-8 max-w-[34rem] text-lg leading-relaxed">
              Pick a venue, a day and a rain line. Hyetra counts the 51 ECMWF ensemble runs from Open-Meteo live, opens a pm-AMM market on Solana
              devnet at that share (19 of 51 runs over 5 mm opens at 37%), and quotes what 400 USDC of cover costs. Settlement reads seed data in this
              build.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-5">
              <Button asChild size="lg">
                <Link href="/hedge/venue">Price my rain hedge</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/hedge/board">See the market board</Link>
              </Button>
            </div>
            <p className="mt-5 text-sm text-muted-foreground">Four short steps. Your wallet is never asked to sign.</p>
          </div>
          <div className="hyetra-stack-cut bg-primary px-5 pb-14 pt-16 sm:px-8 lg:w-[56%] lg:bg-transparent lg:py-16 lg:pl-20">
            <RainGaugeStage markets={openMarkets} />
          </div>
        </div>
      </section>

      {/* The problem, folded behind one line. */}
      <section className="mx-auto mt-28 max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col gap-12 lg:flex-row lg:items-end">
          <div className="lg:w-1/2">
            <h2 className="text-3xl leading-tight sm:text-5xl">A tent costs money. So does a wet wedding.</h2>
            <details className="mt-8 max-w-[68ch] text-base leading-relaxed">
              <summary className="cursor-pointer font-semibold">
                Small organizers carry the weather risk alone. Here is why.
              </summary>
              <div className="mt-4 space-y-4 text-muted-foreground">
                <p>
                  Event cancellation cover is rarely sold close to the date, and parametric rain policies go through brokers and
                  insurers who set the price behind closed doors. A 140 guest garden wedding a week out is not their customer.
                </p>
                <p>
                  Weather prediction markets exist, but the platform chooses the cities and the stations. Nobody lists a market for a
                  vineyard terrace outside Göreme. So the organizer either eats the risk or pays for a tent days early, just in case.
                </p>
                <p>
                  Hyetra lets that organizer open the market themselves, for their own grid cell and their own date, at a price the
                  forecast already agrees with.
                </p>
              </div>
            </details>
          </div>
          <div className="lg:w-1/2">
            <SceneSlot n={2} alt="An organizer holding a phone under the edge of a half-built white tent while rain clouds gather over rows of empty chairs" width={960} height={720} />
          </div>
        </div>
      </section>

      {/* The flow, one card per step route. */}
      <section className="mx-auto mt-28 max-w-7xl px-5 sm:px-8">
        <h2 className="max-w-3xl text-3xl leading-tight sm:text-5xl">Four answers and you are covered.</h2>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FLOW_STEPS.map((s) => (
            <Link key={s.slug} href={`/hedge/${s.slug}`} className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Card className="h-full transition-colors group-hover:bg-primary">
                <CardHeader>
                  <CardTitle className="text-2xl">{s.label}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm leading-relaxed">{s.summary}</CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Open markets: model probability next to the pm-AMM price. */}
      <section id="markets" className="mx-auto mt-28 max-w-7xl scroll-mt-24 px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="text-3xl leading-tight sm:text-5xl">Open markets</h2>
          <Button asChild variant="outline">
            <Link href="/hedge/board">Recount on the market board</Link>
          </Button>
        </div>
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
        <p className="mt-5 max-w-[68ch] text-muted-foreground">
          {openMarkets.length} venues are open right now with {totalVolume.toLocaleString("en-US")} USDC traded (seed records). When the
          forecast moves and the price lags by {Math.round(GAP_ALERT * 100)} points or more, the row says so. This list shows the stored
          forecast; the market board counts the runs again live.
        </p>
        <ul className="mt-10 divide-y divide-border border-y border-border">
          {openMarkets.map((m) => {
            const gap = modelGap(m);
            return (
              <li key={m.id}>
                <Link href={`/result/${m.id}`} className="flex flex-col gap-3 py-6 hover:bg-surface sm:flex-row sm:items-center sm:gap-8 sm:px-4">
                  <div className="sm:w-[38%]">
                    <p className="font-display text-lg">{m.city}</p>
                    <p className="text-sm text-muted-foreground">{m.event}</p>
                  </div>
                  <p className="text-sm sm:w-[22%]">
                    {fmtDate(m.date)}, over {m.thresholdMm} mm
                  </p>
                  <p className="text-sm sm:w-[22%]">
                    Model {pct(m.modelNow)}, market <strong>{pct(m.marketPrice)}</strong>
                  </p>
                  <div className="sm:w-[18%] sm:text-right">
                    {Math.abs(gap) >= GAP_ALERT ? (
                      <Badge variant={gap > 0 ? "default" : "ink"}>{gap > 0 ? "Model says wetter" : "Model says drier"}</Badge>
                    ) : (
                      <Badge variant="secondary">In line</Badge>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
        </>
        )}
      </section>

      {/* Settlement. */}
      {lastSettled && (
      <section className="mx-auto mt-28 max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col gap-12 lg:flex-row lg:items-center">
          <div className="lg:w-1/2">
            <SceneSlot n={3} alt="A rain gauge beside a wet harbour promenade at dusk, water above the marked line, with a phone showing a USDC balance going up" width={960} height={720} />
          </div>
          <div className="lg:w-1/2">
            <h2 className="text-3xl leading-tight sm:text-5xl">Settled by the rain that fell.</h2>
            <p className="mt-6 max-w-[60ch] text-lg leading-relaxed">
              On {fmtDate(lastSettled.date)} Open-Meteo recorded {lastSettled.observedMm} mm over {lastSettled.city}. The threshold was{" "}
              {lastSettled.thresholdMm} mm, so every YES token on the {lastSettled.event.toLowerCase()} market redeemed for 1 USDC and{" "}
              {lastSettled.organizer} got their {lastSettled.organizerLossUsdc} USDC back.
            </p>
            <p className="mt-4 max-w-[60ch] text-sm text-muted-foreground">
              Seed record: the rainfall is read live from Open-Meteo, the YES or NO outcome is fixture data until the resolver ships.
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
