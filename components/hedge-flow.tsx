"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiCallError, postJson } from "@/lib/api";
import type { ErrorCode } from "@/lib/errors";
import { DEFAULT_L0, FLOW_STEPS, flowQuery, type FlowState, type StepSlug } from "@/lib/flow";
import { seedPrice } from "@/lib/market-math";
import { costToCover, daysUntil, effectiveLiquidity } from "@/lib/pmamm";
import type { AdapterResult, OpenMarketRequest, OpenMarketResult, VenueShortcut } from "@/lib/types";
import { fetchEnsembleDay, gridCellKm, membersAbove, searchPlaces, type EnsembleDay, type Place } from "@/lib/weather";
import { cn } from "@/lib/utils";

const pct = (p: number) => `${Math.round(p * 100)}%`;
const usdc = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} USDC`;

function isoDay(offset: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

/** Visitor-facing line per error code. The server hint follows it when it adds detail. */
function errorLine(code: ErrorCode, hint: string): string {
  switch (code) {
    case "invalid_input":
      return `One of the answers is out of range. ${hint}`;
    case "upstream_timeout":
      return "Open-Meteo or Solana devnet did not answer in time. Nothing was charged. Try again.";
    case "upstream_error":
      return `A service on the way failed. ${hint}`;
    case "parse_failure":
      return "A service sent an answer Hyetra could not read. Try again in a minute.";
    case "not_configured":
      return `The devnet demo signer is not ready on this deployment. ${hint}`;
  }
}

type Ensemble = { status: "idle" } | { status: "loading" } | { status: "error"; message: string } | { status: "ready"; day: EnsembleDay };

function useEnsemble(lat: number | null, lon: number | null, date: string): Ensemble {
  const [state, setState] = useState<Ensemble>({ status: "idle" });
  useEffect(() => {
    if (lat === null || lon === null || !date) {
      setState({ status: "idle" });
      return;
    }
    const ctrl = new AbortController();
    setState({ status: "loading" });
    fetchEnsembleDay(lat, lon, date, ctrl.signal)
      .then((day) => setState({ status: "ready", day }))
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setState({ status: "error", message: e instanceof Error ? e.message : "Ensemble request failed" });
      });
    return () => ctrl.abort();
  }, [lat, lon, date]);
  return state;
}

function FlowProgress({ current, query }: { current: StepSlug; query: string }) {
  const idx = FLOW_STEPS.findIndex((s) => s.slug === current);
  return (
    <nav aria-label="Hedge progress">
      <ol className="flex flex-wrap gap-1">
        {FLOW_STEPS.map((s, i) => (
          <li key={s.slug}>
            <Link
              href={`/hedge/${s.slug}?${query}`}
              aria-current={s.slug === current ? "step" : undefined}
              className={cn(
                "block px-4 py-2 text-sm font-semibold",
                s.slug === current ? "bg-primary text-primary-foreground" : i < idx ? "bg-foreground text-background" : "bg-surface text-muted-foreground hover:text-foreground"
              )}
            >
              {s.label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function MemberBars({ totals, threshold }: { totals: number[]; threshold: number }) {
  const sorted = [...totals].sort((a, b) => a - b);
  const max = Math.max(...sorted, threshold * 1.4, 1);
  return (
    <div className="mt-4 overflow-x-auto">
      <div className="relative flex h-40 min-w-[16rem] items-end gap-[2px] bg-background p-2" aria-hidden>
        <div className="absolute inset-x-0 border-t-2 border-dashed border-foreground" style={{ bottom: `calc(${(threshold / max) * 100}% * 0.94 + 0.5rem)` }} />
        {sorted.map((t, i) => (
          <div key={i} className={cn("flex-1", t > threshold ? "bg-foreground" : "bg-deep")} style={{ height: `${Math.max((t / max) * 94, 1.5)}%` }} />
        ))}
      </div>
    </div>
  );
}

export function HedgeFlow({
  step,
  initial,
  venueShortcuts,
  adapterMode,
}: {
  step: StepSlug;
  initial: FlowState;
  venueShortcuts: VenueShortcut[];
  adapterMode: "fake" | "real";
}) {
  const router = useRouter();
  const [s, setS] = useState<FlowState>(initial);
  const [query, setQuery] = useState(initial.venue);
  const [places, setPlaces] = useState<Place[]>([]);
  const [searchState, setSearchState] = useState<"idle" | "loading" | "error">("idle");
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  const ens = useEnsemble(s.lat, s.lon, s.date);
  const idx = FLOW_STEPS.findIndex((x) => x.slug === step);
  const meta = FLOW_STEPS[idx];
  const next = FLOW_STEPS[idx + 1];
  const prev = FLOW_STEPS[idx - 1];
  const q = flowQuery(s);

  // Venue search against Open-Meteo geocoding, debounced.
  useEffect(() => {
    if (step !== "venue" || query.trim().length < 2 || query === s.venue) {
      setPlaces([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setSearchState("loading");
      searchPlaces(query, ctrl.signal)
        .then((r) => {
          setPlaces(r);
          setSearchState("idle");
        })
        .catch(() => {
          if (!ctrl.signal.aborted) setSearchState("error");
        });
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, step, s.venue]);

  const pricing = useMemo(() => {
    if (ens.status !== "ready") return null;
    const above = membersAbove(ens.day.totals, s.mm);
    const p = seedPrice(above, ens.day.totals.length);
    const days = daysUntil(s.date);
    const L = effectiveLiquidity(DEFAULT_L0, days);
    const quote = s.loss > 0 ? costToCover(p, L, s.loss) : null;
    return { above, total: ens.day.totals.length, p, raw: above / ens.day.totals.length, days, L, quote };
  }, [ens, s.mm, s.loss, s.date]);

  const canContinue =
    step === "venue" ? s.lat !== null && s.lon !== null : step === "date" ? Boolean(s.date) : step === "threshold" ? s.mm > 0 : Boolean(pricing?.quote);

  async function openAndHedge() {
    if (!pricing?.quote || s.lat === null || s.lon === null) return;
    const quote = pricing.quote;
    setActionError("");
    try {
      setBusy("Opening the market at the forecast price");
      const body: OpenMarketRequest = { placeName: s.venue, lat: s.lat, lon: s.lon, date: s.date, thresholdMm: s.mm, lossUsdc: s.loss };
      const opened = (await postJson<OpenMarketResult>("/api/markets/open", body)).data;
      setBusy("Buying YES cover");
      const bought = (await postJson<AdapterResult>(`/api/markets/${encodeURIComponent(opened.marketAddress ?? "draft")}/buy`, { usdcIn: quote.usdcIn })).data;
      // The server count sets the price that was opened; the result page shows that one.
      const extra = new URLSearchParams({
        p: opened.seed.seedPrice.toFixed(4),
        above: String(opened.seed.above),
        total: String(opened.seed.members),
        cost: quote.usdcIn.toFixed(2),
        yes: quote.yesOut.toFixed(2),
        src: opened.source === "devnet" && bought.source === "devnet" ? "devnet" : "sample",
      });
      if (opened.marketAddress) extra.set("market", opened.marketAddress);
      if (opened.signature) extra.set("openSig", opened.signature);
      if (bought.signature) extra.set("buySig", bought.signature);
      if (opened.seedMode) extra.set("seedMode", opened.seedMode);
      router.push(`/result/draft?${q}&${extra.toString()}`);
    } catch (e) {
      setBusy(null);
      setActionError(e instanceof ApiCallError ? errorLine(e.code, e.hint) : "The market could not be opened. Try again.");
    }
  }

  const cell = s.lat !== null ? gridCellKm(s.lat) : null;

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <FlowProgress current={step} query={q} />

      <div className="mt-14 flex flex-col gap-14 lg:flex-row">
        {/* The one question of this step. */}
        <div className="hyetra-enter lg:w-[52%]">
          <p className="text-sm font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Step {idx + 1} of {FLOW_STEPS.length}
          </p>
          <h1 className="mt-4 text-4xl leading-tight sm:text-6xl">{meta.question}</h1>
          <p className="mt-5 max-w-[60ch] text-muted-foreground">{meta.summary}</p>

          <div className="mt-10">
            {step === "venue" && (
              <div className="space-y-5">
                <label htmlFor="venue" className="text-sm font-semibold">Venue or town</label>
                <Input id="venue" value={query} placeholder="Göreme, Nevşehir" autoComplete="off" onChange={(e) => setQuery(e.target.value)} />
                {searchState === "loading" && <p className="text-sm text-muted-foreground">Searching Open-Meteo places...</p>}
                {searchState === "error" && <p className="text-sm text-bad">Place search failed. Try a shortcut below or search again.</p>}
                {places.length > 0 && (
                  <ul className="space-y-1">
                    {places.map((p) => (
                      <li key={p.id}>
                        <Button
                          variant="ghost"
                          className="h-auto w-full justify-start whitespace-normal bg-surface py-3 text-left"
                          onClick={() => {
                            const label = [p.name, p.admin1, p.country].filter(Boolean).join(", ");
                            setS({ ...s, venue: label, lat: p.latitude, lon: p.longitude });
                            setQuery(label);
                            setPlaces([]);
                          }}
                        >
                          {[p.name, p.admin1, p.country].filter(Boolean).join(", ")}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                <div>
                  <p className="text-sm font-semibold">Or start from a seed venue</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {venueShortcuts.map((v) => (
                      <Button
                        key={v.label}
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          const label = `${v.venue}, ${v.label}`;
                          setS({ ...s, venue: label, lat: v.lat, lon: v.lon });
                          setQuery(label);
                        }}
                      >
                        {v.label.split(",")[0]}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === "date" && (
              <div className="space-y-5">
                <label htmlFor="date" className="text-sm font-semibold">Event date (the ensemble covers the next 15 days)</label>
                <Input id="date" type="date" min={isoDay(0)} max={isoDay(14)} value={s.date} onChange={(e) => setS({ ...s, date: e.target.value })} />
                <div className="flex flex-wrap gap-2">
                  {[3, 7, 11].map((d) => (
                    <Button key={d} size="sm" variant="secondary" onClick={() => setS({ ...s, date: isoDay(d) })}>
                      In {d} days
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {step === "threshold" && (
              <div className="space-y-5">
                <label htmlFor="mm" className="text-sm font-semibold">YES pays if the day total is above (mm)</label>
                <Input id="mm" type="number" min={0.5} step={0.5} value={s.mm} onChange={(e) => setS({ ...s, mm: Number(e.target.value) || 0 })} />
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 5, 10, 20].map((mm) => (
                    <Button key={mm} size="sm" variant={s.mm === mm ? "default" : "secondary"} onClick={() => setS({ ...s, mm })}>
                      {mm} mm
                    </Button>
                  ))}
                </div>
                <p className="text-sm text-muted-foreground">5 mm ruins an unroofed dinner. 1 mm is enough to soak chairs and sound gear.</p>
              </div>
            )}

            {step === "cover" && (
              <div className="space-y-5">
                <label htmlFor="loss" className="text-sm font-semibold">Your loss if it rains (USDC)</label>
                <Input id="loss" type="number" min={1} step={10} value={s.loss} onChange={(e) => setS({ ...s, loss: Number(e.target.value) || 0 })} />
                <p className="text-sm text-muted-foreground">Tent rental, a deposit you lose, a band you still pay. The hedge pays this amount back if YES settles.</p>
              </div>
            )}
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            {prev && (
              <Button variant="outline" asChild>
                <Link href={`/hedge/${prev.slug}?${q}`}>Back to {prev.label.toLowerCase()}</Link>
              </Button>
            )}
            {next ? (
              <Button size="lg" disabled={!canContinue} onClick={() => router.push(`/hedge/${next.slug}?${q}`)}>
                Continue to {next.label.toLowerCase()}
              </Button>
            ) : (
              <Button size="lg" disabled={!canContinue || busy !== null} onClick={openAndHedge}>
                {busy ?? "Open market and buy cover"}
              </Button>
            )}
          </div>
          {!next && (
            <p className="mt-4 max-w-[60ch] text-sm text-muted-foreground">
              {adapterMode === "real"
                ? "Devnet demo signer: one click opens a pm-AMM market on Solana devnet at the forecast price and buys YES. No wallet is asked; the server signs with a funded devnet key. Resolve and claim stay simulated."
                : "Sample data: the market open and the buy run through the fake adapter because no funded devnet demo signer is configured. No transaction is sent."}
            </p>
          )}
          {actionError && (
            <p role="alert" className="mt-4 text-sm text-bad">
              {actionError}
            </p>
          )}
        </div>

        {/* Live preview of the outcome so far. */}
        <aside className="lg:w-[48%]" aria-live="polite">
          <Card>
            <CardHeader>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Your hedge so far</p>
              <CardTitle className="text-2xl">{s.venue || "No venue yet"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 text-sm leading-relaxed">
              {cell ? (
                <p>
                  Priced and settled on the forecast grid cell around {s.lat?.toFixed(2)}, {s.lon?.toFixed(2)}, roughly {cell.ns} by {cell.ew} km. Price
                  and payout read the same cell, so there is no station mismatch.
                </p>
              ) : (
                <p className="text-muted-foreground">Pick a venue to pin the grid cell that prices and settles your market.</p>
              )}

              {s.date && <p>Event day: <strong>{s.date}</strong>{pricing ? `, ${pricing.days.toFixed(1)} days to close` : ""}.</p>}

              {ens.status === "loading" && <p className="text-muted-foreground">Fetching 51 ECMWF ensemble runs from Open-Meteo...</p>}
              {ens.status === "error" && (
                <div className="bg-background p-4">
                  <Badge variant="warn">No forecast</Badge>
                  <p className="mt-2">{ens.message}. Pick a date inside the next 15 days.</p>
                </div>
              )}
              {ens.status === "ready" && pricing && (
                <div>
                  <p>
                    <strong className="font-display text-3xl">{pricing.above}</strong> of {pricing.total} runs give more than {s.mm} mm. Opening price:{" "}
                    <strong>{pct(pricing.p)}</strong> per YES.
                  </p>
                  <MemberBars totals={ens.day.totals} threshold={s.mm} />
                  <p className="mt-2 text-xs text-muted-foreground">
                    Each bar is one ensemble run, sorted by its day total. Dashed line: your threshold. Source:{" "}
                    <a href={ens.day.url} target="_blank" rel="noreferrer" className="underline">Open-Meteo Ensemble API</a>.
                  </p>
                </div>
              )}

              {step === "cover" && pricing?.quote && (
                <div className="bg-primary p-5 text-primary-foreground">
                  <p className="text-base">
                    Pay <strong className="font-display text-2xl">{usdc(pricing.quote.usdcIn)}</strong> for {pricing.quote.yesOut.toFixed(1)} YES. If it rains
                    past {s.mm} mm you receive {usdc(pricing.quote.payoutIfRain)}.
                  </p>
                  <p className="mt-3 text-sm">
                    Average fill {pct(pricing.quote.avgPrice)}, price moves from {pct(pricing.quote.priceBefore)} to {pct(pricing.quote.priceAfter)}. Pool
                    liquidity L_eff = {DEFAULT_L0} x sqrt({pricing.days.toFixed(1)} days) = {pricing.L.toFixed(0)}.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
