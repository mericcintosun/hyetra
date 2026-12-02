"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Entrance } from "@/components/entrance";
import { GaugeFocus } from "@/components/rain-gauge-stage";
import { CopyValue } from "@/components/result-actions";
import { SceneSlot } from "@/components/scene-slot";
import { EmptyState, ErrorState } from "@/components/state-blocks";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { WalletSlot as WalletStatus } from "@/components/wallet-slot";
import { ApiCallError, attemptKey, clearAttemptKey, postJson } from "@/lib/api";
import type { ErrorCode } from "@/lib/errors";
import { BOARD_SLUG, DEFAULT_L0, FLOW_STEPS, flowQuery, type FlowState, type HedgeRouteSlug, type StepSlug } from "@/lib/flow";
import { seedPrice } from "@/lib/market-math";
import { costToCover, daysUntil, effectiveLiquidity } from "@/lib/pmamm";
import type { BuyResult, OpenMarketRequest, OpenMarketResult, VenueShortcut } from "@/lib/types";
import { phaseForError, type TxPhase } from "@/lib/wallet-state";
import { fetchEnsembleDay, gridCellKm, membersAbove, searchPlaces, type EnsembleDay, type Place } from "@/lib/weather";
import { cn } from "@/lib/utils";

const pct = (p: number) => `${Math.round(p * 100)}%`;
const usdc = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} USDC`;
const shortAddr = (s: string) => (s.length > 12 ? `${s.slice(0, 4)}...${s.slice(-4)}` : s);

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

type Ensemble =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "empty"; message: string }
  | { status: "ready"; day: EnsembleDay };

/** "No runs for this day" is an empty answer, not a failure: the date sits outside the window or the model has no members. */
const EMPTY_ENSEMBLE = /outside|no precipitation members|no hourly data/i;

/**
 * The one fetching effect of the date, threshold and cover steps. Not chained to any
 * other fetch. fetchEnsembleDay caches by cell and date in lib/weather.ts, so the
 * threshold and cover steps reuse the response the date step already fetched.
 */
function useEnsemble(lat: number | null, lon: number | null, date: string, enabled: boolean): Ensemble & { retry: () => void } {
  const [state, setState] = useState<Ensemble>({ status: "idle" });
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!enabled || lat === null || lon === null || !date) {
      setState({ status: "idle" });
      return;
    }
    const ctrl = new AbortController();
    setState({ status: "loading" });
    fetchEnsembleDay(lat, lon, date, ctrl.signal)
      .then((day) => setState(day.totals.length === 0 ? { status: "empty", message: "The ensemble returned no runs for that day." } : { status: "ready", day }))
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return;
        const message = e instanceof Error ? e.message : "Ensemble request failed";
        setState(EMPTY_ENSEMBLE.test(message) ? { status: "empty", message } : { status: "error", message });
      });
    return () => ctrl.abort();
  }, [lat, lon, date, enabled, nonce]);
  const retry = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, retry };
}

/** The persistent progress indicator: the four steps, then the market board as a separate stop. */
export function FlowProgress({ current, query }: { current: HedgeRouteSlug; query: string }) {
  const idx = FLOW_STEPS.findIndex((s) => s.slug === current);
  const qs = query ? `?${query}` : "";
  return (
    <nav aria-label="Hedge progress" className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <ol className="flex flex-wrap gap-1">
        {FLOW_STEPS.map((s, i) => (
          <li key={s.slug}>
            <Link
              href={`/hedge/${s.slug}${qs}`}
              aria-current={s.slug === current ? "step" : undefined}
              className={cn(
                "flex min-h-11 items-center px-4 text-sm font-semibold",
                s.slug === current ? "bg-primary text-primary-foreground" : i < idx ? "bg-foreground text-background" : "bg-surface text-muted-foreground hover:text-foreground"
              )}
            >
              {s.label}
            </Link>
          </li>
        ))}
      </ol>
      <Link
        href={`/hedge/${BOARD_SLUG}`}
        aria-current={current === BOARD_SLUG ? "page" : undefined}
        className={cn(
          "flex min-h-11 items-center px-4 text-sm font-semibold underline-offset-4",
          current === BOARD_SLUG ? "bg-primary text-primary-foreground" : "text-foreground underline decoration-primary decoration-2"
        )}
      >
        Market board
      </Link>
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

type SearchState = "idle" | "loading" | "error" | "empty";

export function HedgeFlow({
  step,
  initial,
  venueShortcuts,
  adapterMode,
  programId,
  programExplorerUrl,
}: {
  step: StepSlug;
  initial: FlowState;
  venueShortcuts: VenueShortcut[];
  adapterMode: "fake" | "real";
  /** pm-AMM program id from lib/config.ts, passed down by the server page. */
  programId: string;
  programExplorerUrl: string;
}) {
  const router = useRouter();
  const [s, setS] = useState<FlowState>(initial);
  const [query, setQuery] = useState(initial.venue);
  const [places, setPlaces] = useState<Place[]>([]);
  const [searchState, setSearchState] = useState<SearchState>("idle");
  const [searchNonce, setSearchNonce] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [txPhase, setTxPhase] = useState<TxPhase>("none");
  const [tx, setTx] = useState<{ signature: string | null; explorerUrl: string | null }>({ signature: null, explorerUrl: null });
  // The open of this attempt, kept so a retry after a failed buy does not open a second market.
  const openedRef = useRef<{ q: string; result: OpenMarketResult } | null>(null);

  const ens = useEnsemble(s.lat, s.lon, s.date, step !== "venue");
  const idx = FLOW_STEPS.findIndex((x) => x.slug === step);
  const meta = FLOW_STEPS[idx];
  const next = FLOW_STEPS[idx + 1];
  const prev = FLOW_STEPS[idx - 1];
  const q = flowQuery(s);
  const signerLabel = adapterMode === "real" ? "Devnet demo signer" : "Sample data";
  // Set after the open of this attempt succeeds, so a retry of the buy names the real market.
  const [openedMarket, setOpenedMarket] = useState<string | null>(null);

  // The one fetching effect of the venue step: Open-Meteo geocoding, debounced.
  useEffect(() => {
    if (step !== "venue" || query.trim().length < 2 || query === s.venue) {
      setPlaces([]);
      setSearchState("idle");
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setSearchState("loading");
      searchPlaces(query, ctrl.signal)
        .then((r) => {
          setPlaces(r);
          setSearchState(r.length === 0 ? "empty" : "idle");
        })
        .catch(() => {
          if (!ctrl.signal.aborted) setSearchState("error");
        });
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, step, s.venue, searchNonce]);

  const ensDay = ens.status === "ready" ? ens.day : null;
  const pricing = useMemo(() => {
    if (!ensDay) return null;
    const above = membersAbove(ensDay.totals, s.mm);
    const p = seedPrice(above, ensDay.totals.length);
    const days = daysUntil(s.date);
    const L = effectiveLiquidity(DEFAULT_L0, days);
    const quote = s.loss > 0 ? costToCover(p, L, s.loss) : null;
    return { above, total: ensDay.totals.length, p, raw: above / ensDay.totals.length, days, L, quote };
  }, [ensDay, s.mm, s.loss, s.date]);

  const canContinue =
    step === "venue" ? s.lat !== null && s.lon !== null : step === "date" ? Boolean(s.date) : step === "threshold" ? s.mm > 0 : Boolean(pricing?.quote);

  // The "Try Göreme" shortcut for an empty place search: the Göreme seed venue, or the first one.
  const tryVenue = venueShortcuts.find((v) => v.label.startsWith("Göreme")) ?? venueShortcuts[0] ?? null;
  const tryHref = tryVenue ? `/hedge/venue?${flowQuery({ ...s, venue: `${tryVenue.venue}, ${tryVenue.label}`, lat: tryVenue.lat, lon: tryVenue.lon })}` : "/hedge/venue";

  async function openAndHedge() {
    if (busy !== null || !pricing?.quote || s.lat === null || s.lon === null) return;
    const quote = pricing.quote;
    const attempt = q;
    setActionError("");
    setTx({ signature: null, explorerUrl: null });
    setTxPhase("pending");
    try {
      let opened = openedRef.current?.q === attempt ? openedRef.current.result : null;
      if (!opened) {
        setBusy("Opening the market at the forecast price");
        const body: OpenMarketRequest & { idempotencyKey: string } = {
          placeName: s.venue,
          lat: s.lat,
          lon: s.lon,
          date: s.date,
          thresholdMm: s.mm,
          lossUsdc: s.loss,
          idempotencyKey: attemptKey("open", attempt),
        };
        opened = (await postJson<OpenMarketResult>("/api/markets/open", body)).data;
        openedRef.current = { q: attempt, result: opened };
        setOpenedMarket(opened.marketAddress);
      }
      setBusy("Buying YES cover");
      const bought = (
        await postJson<BuyResult>(`/api/markets/${encodeURIComponent(opened.marketAddress ?? "draft")}/buy`, {
          usdcIn: quote.usdcIn,
          idempotencyKey: attemptKey("buy", attempt),
        })
      ).data;
      clearAttemptKey("open", attempt);
      clearAttemptKey("buy", attempt);
      setTx({ signature: bought.signature ?? opened.signature, explorerUrl: bought.explorerUrl ?? opened.explorerUrl });
      setTxPhase("confirmed");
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
      // Helius priority fee line on the result page (lib/helius.ts reads these two back).
      if (bought.rpc) extra.set("rpc", bought.rpc === "Helius devnet" ? "helius" : "public");
      if (typeof bought.priorityFeeMicroLamports === "number") extra.set("fee", String(bought.priorityFeeMicroLamports));
      router.push(`/result/draft?${attempt}&${extra.toString()}`);
    } catch (e) {
      setBusy(null);
      setTxPhase(phaseForError(e));
      setActionError(e instanceof ApiCallError ? errorLine(e.code, e.hint) : "The market could not be opened. Try again.");
    }
  }

  const cell = s.lat !== null ? gridCellKm(s.lat) : null;

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <FlowProgress current={step} query={q} />

      <div className="mt-14 flex flex-col gap-14 lg:flex-row">
        {/* The one question of this step. */}
        <Entrance className="min-w-0 lg:w-[52%]">
          <p className="text-sm font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Step {idx + 1} of {FLOW_STEPS.length}
          </p>
          <h1 className="mt-4 text-4xl leading-tight sm:text-display">{meta.question}</h1>
          <p className="mt-5 max-w-[60ch] text-muted-foreground">{meta.summary}</p>

          <div className="mt-10">
            {step === "venue" && (
              <div className="space-y-5">
                <label htmlFor="venue" className="text-sm font-semibold">Venue or town</label>
                <Input id="venue" value={query} placeholder="Göreme, Nevşehir" autoComplete="off" onChange={(e) => setQuery(e.target.value)} />
                {searchState === "loading" && <p className="text-sm text-muted-foreground">Searching Open-Meteo places...</p>}
                {searchState === "error" && (
                  <ErrorState
                    title="Place search failed"
                    hint="Open-Meteo geocoding did not answer. Run the same search again, or pick a seed venue below."
                    onRetry={() => setSearchNonce((n) => n + 1)}
                    retryLabel="Search again"
                  />
                )}
                {searchState === "empty" && (
                  <EmptyState
                    title={`No place called "${query.trim()}"`}
                    body="Open-Meteo has no town by that name. Check the spelling, try the nearest town, or start from the Göreme wedding terrace."
                    href={tryHref}
                    cta={`Try ${tryVenue ? tryVenue.label.split(",")[0] : "Göreme"}`}
                  />
                )}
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
                <Input
                  id="loss"
                  type="number"
                  min={1}
                  step={10}
                  value={s.loss}
                  disabled={busy !== null}
                  onChange={(e) => setS({ ...s, loss: Number(e.target.value) || 0 })}
                />
                <p className="text-sm text-muted-foreground">Tent rental, a deposit you lose, a band you still pay. The hedge pays this amount back if YES settles.</p>
              </div>
            )}
          </div>

          {!next && pricing?.quote && (
            <p className="mt-10 max-w-[60ch] bg-surface p-4 text-sm leading-relaxed" data-testid="buy-plain-line">
              {adapterMode === "real" ? (
                <>
                  This buys <strong>{usdc(pricing.quote.usdcIn)}</strong> of YES on{" "}
                  {openedMarket ? (
                    <>
                      market <strong title={openedMarket}>{shortAddr(openedMarket)}</strong>
                    </>
                  ) : (
                    "a new market opened at the forecast price"
                  )}{" "}
                  on Solana devnet, signed by the devnet demo signer. Your wallet is not asked to sign.
                </>
              ) : (
                <>
                  Simulated: this would buy <strong>{usdc(pricing.quote.usdcIn)}</strong> of YES on a new market. No funded devnet demo signer is configured, so no
                  transaction is sent. Your wallet is not asked to sign.
                </>
              )}
            </p>
          )}
          <div className={cn("flex flex-wrap items-center gap-4", !next && pricing?.quote ? "mt-4" : "mt-10")}>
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
              <Button size="lg" disabled={!canContinue || busy !== null} aria-busy={busy !== null} onClick={openAndHedge}>
                {busy ?? (txPhase === "failed" || txPhase === "rejected" ? "Retry: open market and buy cover" : "Open market and buy cover")}
              </Button>
            )}
          </div>
          {!next && (
            <>
              <p className="mt-4 max-w-[60ch] text-sm text-muted-foreground">
                {adapterMode === "real"
                  ? "Devnet demo signer: one click opens a pm-AMM market on Solana devnet at the forecast price and buys YES. No wallet is asked; the server signs with a funded devnet key. Settlement stays on seed data."
                  : "Sample data: the market open and the buy run through the fake adapter because no funded devnet demo signer is configured. No transaction is sent."}
              </p>
              <CopyValue className="mt-3 max-w-[60ch]" label="pm-AMM program" value={programId} href={programExplorerUrl} />
              <WalletStatus
                className="mt-6 max-w-[60ch]"
                txPhase={txPhase}
                signerLabel={signerLabel}
                signature={tx.signature}
                explorerUrl={tx.explorerUrl}
                errorHint={actionError}
                onRetry={busy === null ? openAndHedge : undefined}
              />
            </>
          )}
          {actionError && (
            <p role="alert" className="mt-4 text-sm text-bad">
              {actionError}
            </p>
          )}
          {step === "venue" && (
            <div className="mt-16 max-w-md">
              <SceneSlot n={2} alt="An organizer holding a phone under the edge of a white tent while a rain cloud gathers over rows of empty chairs" width={800} height={760} />
            </div>
          )}
          {step === "cover" && (
            <div className="mt-16 max-w-xl">
              <SceneSlot n={3} alt="A rain gauge filled past its marked line next to a phone whose screen shows a payout arrow, under falling rain" width={960} height={720} />
            </div>
          )}
        </Entrance>

        {/* Live preview of the outcome so far: the gauge follows the live count over the threshold. */}
        <aside className="min-w-0 lg:w-[48%]" aria-live="polite">
          <Card>
            <CardHeader>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Preview of your hedge</p>
              <CardTitle className="text-2xl">{s.venue || "No venue yet"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 text-sm leading-relaxed">
              <GaugeFocus
                above={pricing ? pricing.above : null}
                total={pricing ? pricing.total : 51}
                thresholdMm={s.mm}
                defaultView={step === "venue" || step === "date" ? "overview" : "close"}
              />
              {cell ? (
                <p>
                  Priced and settled on the forecast grid cell around {s.lat?.toFixed(2)}, {s.lon?.toFixed(2)}, roughly {cell.ns} by {cell.ew} km. Price
                  and payout read the same cell, so there is no station mismatch.
                </p>
              ) : (
                <p className="text-muted-foreground">Pick a venue to pin the grid cell that prices and settles your market.</p>
              )}

              {s.date && <p>Event day: <strong>{s.date}</strong>{pricing ? `, ${pricing.days.toFixed(1)} days to close` : ""}.</p>}

              {step === "venue" && s.date && cell && <p className="text-muted-foreground">The 51 ensemble runs load on the next step.</p>}
              {ens.status === "loading" && <p className="text-muted-foreground">Fetching 51 ECMWF ensemble runs from Open-Meteo...</p>}
              {ens.status === "error" && (
                <ErrorState
                  className="bg-background"
                  title="The forecast did not load"
                  hint={`${ens.message}. Open-Meteo may be slow; the same request runs again on retry.`}
                  onRetry={ens.retry}
                  retryLabel="Fetch the runs again"
                />
              )}
              {ens.status === "empty" && (
                <EmptyState
                  className="bg-background"
                  title="No forecast runs for this day"
                  body={`${ens.message}. The ensemble covers the next 15 days. Pick a closer date, or check the venue.`}
                  href={`/hedge/venue?${q}`}
                  cta="Back to the venue"
                  onRetry={ens.retry}
                  retryLabel="Fetch once more"
                />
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
                    <a href={ens.day.url} target="_blank" rel="noopener noreferrer" className="underline">Open-Meteo Ensemble API</a>.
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
