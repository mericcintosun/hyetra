"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SceneSlot } from "@/components/scene-slot";
import { EmptyState, ErrorState } from "@/components/state-blocks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { BoardRow } from "@/lib/data";
import { flowQuery, DEFAULT_FLOW } from "@/lib/flow";
import { cn } from "@/lib/utils";

const pct = (p: number) => `${Math.round(p * 100)}%`;
const fmtDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** The cover step for the board card's venue, date and line, with the default 400 USDC loss. */
function coverHref(r: BoardRow): string {
  return `/hedge/cover?${flowQuery({ ...DEFAULT_FLOW, venue: `${r.venue}, ${r.city}`, lat: r.lat, lon: r.lon, date: r.date, mm: r.thresholdMm })}`;
}

function BoardCard({ r }: { r: BoardRow }) {
  return (
    <li className="flex min-w-0 flex-col bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-xl leading-tight break-words">{r.city}</p>
          <p className="mt-1 text-sm text-muted-foreground break-words">
            {fmtDate(r.date)}, over {r.thresholdMm} mm
          </p>
        </div>
        {r.badge ? <Badge variant={r.gap > 0 ? "default" : "ink"}>{r.badge}</Badge> : <Badge variant="secondary">In line</Badge>}
      </div>

      <p className="mt-6 text-base leading-relaxed">
        <strong className="font-display text-2xl">{pct(r.marketPrice)}</strong> market price against{" "}
        <strong className="font-display text-2xl">{pct(r.modelNow)}</strong> from the model, a gap of {r.gap >= 0 ? "+" : ""}
        {Math.round(r.gap * 100)} points.
      </p>
      <p className={cn("mt-2 text-sm", r.badge ? "font-semibold" : "text-muted-foreground")}>
        {r.onDevnet ? "Devnet opening price" : "Seed market price"}.{" "}
        {r.forecast === "ensemble" ? `Model: ${r.above} of ${r.members} runs, counted just now.` : "Model: Seed forecast."}
      </p>

      <Button asChild className="mt-6 min-h-11 w-full sm:w-auto sm:self-start">
        <Link href={coverHref(r)}>Cover this venue</Link>
      </Button>
    </li>
  );
}

/**
 * DEMO.md step 8: every open market's price next to a fresh ensemble recount, with
 * a badge where the two disagree by GAP_ALERT or more. Rows come from the server
 * page (getAdapter().listMarkets() plus the cached fetchForecastSeed recount).
 */
export function MarketBoard({ rows, failed, gapPoints }: { rows: BoardRow[] | null; failed: boolean; gapPoints: number }) {
  const router = useRouter();
  if (failed || rows === null) {
    return (
      <ErrorState
        className="mt-10"
        title="The market list did not load"
        hint="Reading the open markets failed on the server. Nothing was charged. The board reads them again on retry."
        onRetry={() => router.refresh()}
        retryLabel="Load the board again"
      />
    );
  }
  if (rows.length === 0) {
    return (
      <div className="mt-10 flex flex-col gap-10 md:flex-row md:items-center">
        <div className="md:w-1/3">
          <SceneSlot n={5} alt="An empty market stall under a white tent roof with a dry rain gauge on its counter" width={720} height={720} />
        </div>
        <EmptyState
          className="md:flex-1"
          title="No open markets to compare yet."
          body="This board lists every open market with its price next to a fresh count of the 51 ensemble runs. Price a hedge for a venue and date, and its market shows up here."
          href="/hedge/venue"
          cta="Price a hedge"
        />
      </div>
    );
  }
  const recounted = rows.filter((r) => r.forecast === "ensemble").length;
  const flagged = rows.filter((r) => r.badge !== null).length;
  return (
    <>
      <p className="mt-6 max-w-[68ch] text-muted-foreground">
        {rows.length} open markets. {recounted} recounted from Open-Meteo just now, {rows.length - recounted} on the seed forecast. {flagged} show a gap of{" "}
        {gapPoints} points or more.
      </p>
      <ul className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((r) => (
          <BoardCard key={r.id} r={r} />
        ))}
      </ul>
    </>
  );
}
