import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Entrance } from "@/components/entrance";
import { FlowProgress, HedgeFlow } from "@/components/hedge-flow";
import { BoardSkeleton } from "@/components/loading-blocks";
import { MarketBoard } from "@/components/market-board";
import { getAdapter } from "@/lib/adapter";
import { PMAMM_PROGRAM_ID } from "@/lib/config";
import { boardRow, GAP_ALERT, shortcutsFrom, type BoardRow } from "@/lib/data";
import { BOARD_SLUG, FLOW_STEPS, isHedgeRoute, parseFlow } from "@/lib/flow";
import { fetchForecastSeed } from "@/lib/forecast-seed";
import { explorerUrl } from "@/lib/explorer";

type Params = Promise<{ step: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

export function generateStaticParams() {
  return [...FLOW_STEPS.map((s) => ({ step: s.slug })), { step: BOARD_SLUG }];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { step } = await params;
  if (step === BOARD_SLUG) return { title: "Market board: model against market" };
  const meta = FLOW_STEPS.find((s) => s.slug === step);
  return { title: meta ? `${meta.label}: price a rain hedge` : "Price a rain hedge" };
}

/**
 * DEMO.md step 8. Market prices come from getAdapter().listMarkets() (seed records,
 * plus markets this server opened on devnet in real mode). Each open market's share is
 * recounted through fetchForecastSeed, which caches per cell and date for 10 minutes,
 * so a reload does not hit Open-Meteo again. A failed recount keeps the seed modelNow
 * and the card says "Seed forecast".
 */
async function BoardData() {
  let rows: BoardRow[] | null = null;
  try {
    const open = (await getAdapter().listMarkets()).filter((m) => m.status === "open");
    const recounts = await Promise.allSettled(open.map((m) => fetchForecastSeed(m.lat, m.lon, m.date, m.thresholdMm)));
    rows = open.map((m, i) => {
      const r = recounts[i];
      return boardRow(m, r.status === "fulfilled" ? r.value : null);
    });
  } catch {
    rows = null;
  }
  return <MarketBoard rows={rows} failed={rows === null} gapPoints={Math.round(GAP_ALERT * 100)} />;
}

function BoardPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <FlowProgress current={BOARD_SLUG} query="" />
      <Entrance className="mt-14 max-w-4xl">
        <p className="text-sm font-bold uppercase tracking-[0.12em] text-muted-foreground">Model against market</p>
        <h1 className="mt-4 text-4xl leading-tight sm:text-display">Where the forecast and the price disagree.</h1>
        <p className="mt-5 text-lg text-muted-foreground">Each card puts the market price next to a fresh count of the 51 ECMWF runs above the line.</p>
        <details className="hyetra-fold mt-4">
          <summary>How to read a card</summary>
          <p className="mt-3 max-w-[60ch] text-muted-foreground">
            The runs are counted again from Open-Meteo on each load (cached for 10 minutes). A gap of {Math.round(GAP_ALERT * 100)} points or more gets a badge: that is
            the cheap side for a trader who trusts the forecast. A card whose recount failed keeps the stored value and says "Seed forecast".
          </p>
        </details>
      </Entrance>
      <Suspense fallback={<BoardSkeleton />}>
        <BoardData />
      </Suspense>
    </div>
  );
}

export default async function HedgeStepPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { step } = await params;
  if (!isHedgeRoute(step)) notFound();
  // Read before the board branch so /hedge/board renders per request (a fresh recount), not once at build.
  const sp = await searchParams;
  if (step === BOARD_SLUG) return <BoardPage />;
  const initial = parseFlow(sp);
  // Seed venues become one tap shortcuts; the first five markets, read through the adapter seam.
  const adapter = getAdapter();
  let venueShortcuts: ReturnType<typeof shortcutsFrom> = [];
  try {
    venueShortcuts = shortcutsFrom(await adapter.listMarkets());
  } catch (e) {
    // Shortcuts are a convenience: the place search still works without them.
    console.warn("[core] venue_shortcuts_failed", e instanceof Error ? e.message : "unknown");
  }
  // Keyed by step and query so browser back and forward restore exactly what the URL holds.
  // Only derived strings reach the client component, never config or the adapter.
  return (
    <HedgeFlow
      key={`${step}?${JSON.stringify(sp)}`}
      step={step}
      initial={initial}
      venueShortcuts={venueShortcuts}
      adapterMode={adapter.mode}
      programId={PMAMM_PROGRAM_ID}
      programExplorerUrl={explorerUrl(PMAMM_PROGRAM_ID)}
    />
  );
}
