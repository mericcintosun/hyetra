"use client";

import { Component, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SceneSlot } from "@/components/scene-slot";
import type { GaugeView } from "@/components/gauge-camera";
import type { GaugePalette, GaugeTone } from "@/components/rain-gauge-canvas";
import type { RainMarket } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The SVG stand-in for the 3D gauge: while the canvas loads, without WebGL, or after a WebGL error. */
function GaugeFallback() {
  return <SceneSlot n={1} alt="A clear rain gauge on a vineyard terrace, filled a little over a third, with a ring of small forecast markers around its base" width={960} height={640} />;
}

const RainGaugeCanvas = dynamic(() => import("@/components/rain-gauge-canvas"), {
  ssr: false,
  loading: () => <GaugeFallback />,
});

class GaugeBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <GaugeFallback /> : this.props.children;
  }
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

function readPalette(): GaugePalette {
  const s = getComputedStyle(document.documentElement);
  const v = (name: string) => s.getPropertyValue(name).trim();
  return { ink: v("--foreground"), ground: v("--background"), surface: v("--surface"), deep: v("--deep"), line: v("--border"), accent: v("--accent") };
}

/** Palette from the CSS tokens, WebGL support and the reduced motion preference, read after mount. */
function useGaugeEnv() {
  const [palette, setPalette] = useState<GaugePalette | null>(null);
  const [webgl, setWebgl] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    setPalette(readPalette());
    setWebgl(hasWebGL());
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return { palette, webgl, reducedMotion };
}

const VIEW_KEY = "hyetra:gauge-view";

/** The viewpoint the previous route left the gauge in, so the camera can move from it. */
function usePreviousView(current: GaugeView): GaugeView {
  const [from, setFrom] = useState<GaugeView>(current);
  useEffect(() => {
    try {
      const prev = window.sessionStorage.getItem(VIEW_KEY);
      if (prev === "overview" || prev === "close") setFrom(prev);
      window.sessionStorage.setItem(VIEW_KEY, current);
    } catch {
      // Private mode without storage: the camera simply starts at the current viewpoint.
    }
  }, [current]);
  return from;
}

const TURN = Math.PI / 6;

interface SlotProps {
  above: number;
  total: number;
  tone: GaugeTone;
  view: GaugeView;
  fromView: GaugeView;
  spin: number;
  resetKey: number;
  label: string;
}

/** The canvas or its SVG fallback, inside the error boundary. All text stays in HTML around it. */
function GaugeSlot({ above, total, tone, view, fromView, spin, resetKey, label }: SlotProps) {
  const { palette, webgl, reducedMotion } = useGaugeEnv();
  return (
    <div className="relative aspect-[4/3] w-full touch-pan-y" role="img" aria-label={label}>
      {palette && webgl ? (
        <GaugeBoundary>
          <RainGaugeCanvas
            above={above}
            total={total}
            palette={palette}
            reducedMotion={reducedMotion}
            tone={tone}
            view={view}
            fromView={fromView}
            spin={spin}
            resetKey={resetKey}
          />
        </GaugeBoundary>
      ) : (
        <GaugeFallback />
      )}
    </div>
  );
}

/** Button alternative to dragging: turn the gauge a twelfth of a circle either way, or reset it. */
function TurnButtons({ onTurn, onReset, onAccent }: { onTurn: (d: number) => void; onReset: () => void; onAccent: boolean }) {
  const variant = onAccent ? "outline" : "secondary";
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Turn the rain gauge">
      <Button type="button" size="sm" variant={variant} onClick={() => onTurn(-TURN)}>
        Turn left
      </Button>
      <Button type="button" size="sm" variant={variant} onClick={() => onTurn(TURN)}>
        Turn right
      </Button>
      <Button type="button" size="sm" variant={variant} onClick={onReset}>
        Reset view
      </Button>
    </div>
  );
}

const pct = (p: number) => `${Math.round(p * 100)}%`;
const fmtDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/**
 * Home, on the chartreuse diagonal block. Signature interaction 1 (K6): one orbitable rain
 * gauge built from primitives, with Turn left, Turn right and Reset view as the keyboard
 * alternative to dragging. The fill and the inked ring markers are the selected seed market's
 * `membersAbove` of `members` (Göreme: 19 of 51); picking another venue refills the gauge.
 */
export function RainGaugeStage({ markets: openMarkets }: { markets: RainMarket[] }) {
  const [selectedId, setSelectedId] = useState(openMarkets[0]?.id ?? "");
  const [spin, setSpin] = useState(0);
  const [resetKey, setResetKey] = useState(0);
  const fromView = usePreviousView("overview");

  const m = openMarkets.find((x) => x.id === selectedId) ?? openMarkets[0];
  if (!m) {
    return (
      <div className="flex flex-col gap-6">
        <GaugeFallback />
        <p className="text-lg leading-snug">No open market to fill the gauge yet. Price a hedge and yours fills it first.</p>
        <Link href="/hedge/venue" className="inline-flex min-h-11 items-center self-start text-base font-semibold underline decoration-2 underline-offset-4">
          Price a hedge
        </Link>
      </div>
    );
  }
  const p = m.membersAbove / m.members;
  const place = m.city.split(",")[0];

  return (
    <div className="flex flex-col gap-6">
      <GaugeSlot
        above={m.membersAbove}
        total={m.members}
        tone="accent"
        view="overview"
        fromView={fromView}
        spin={spin}
        resetKey={resetKey}
        label={`Rain gauge for ${m.city}: ${m.membersAbove} of ${m.members} forecast runs above ${m.thresholdMm} mm`}
      />
      <TurnButtons
        onAccent
        onTurn={(d) => setSpin((s) => s + d)}
        onReset={() => {
          setSpin(0);
          setResetKey((k) => k + 1);
        }}
      />

      <div aria-live="polite">
        <p className="font-display text-[clamp(5rem,14vw,9rem)] leading-[0.9] tracking-tight">
          {m.membersAbove}
          <span className="text-[0.32em] tracking-normal"> of {m.members}</span>
        </p>
        <p className="mt-4 text-lg leading-snug">
          forecast runs say more than {m.thresholdMm} mm at {m.venue}, {place}, on {fmtDay(m.date)}. The market opened at <strong>{pct(p)}</strong> and trades at{" "}
          <strong>{pct(m.marketPrice)}</strong> now.
        </p>
        <Link href={`/result/${m.id}`} className="mt-2 inline-flex min-h-11 items-center text-base font-semibold underline decoration-2 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Open the {place} market
        </Link>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Pick a seed venue">
        {openMarkets.slice(0, 6).map((x) => (
          <Button
            key={x.id}
            type="button"
            size="sm"
            variant="ghost"
            aria-pressed={x.id === m.id}
            onClick={() => setSelectedId(x.id)}
            className={cn(x.id === m.id ? "bg-foreground text-background hover:bg-foreground" : "hover:bg-background")}
          >
            {x.city.split(",")[0]}
          </Button>
        ))}
      </div>
    </div>
  );
}

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/** 0 to 99 in words ("nineteen", "fifty-one"); larger counts stay as digits. */
export function countInWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 99) return String(n);
  if (n < 20) return ONES[n];
  const t = TENS[Math.floor(n / 10)];
  return n % 10 === 0 ? t : `${t}-${ONES[n % 10]}`;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The gauge in a step preview or on a result page, on SURFACE or white.
 * Signature interaction 2: `above` is the real count of ensemble runs over the threshold
 * (the live Open-Meteo count in the hedge flow, the seed `membersAbove` on a seed result);
 * changing the venue, date or threshold changes it and the water and the ring follow.
 * Signature interaction 3: `view` comes from the step (overview on venue and date, close on
 * threshold, cover and results); the camera moves from the previous route's viewpoint, and a
 * button toggles between the two.
 */
export function GaugeFocus({
  above,
  total,
  thresholdMm,
  defaultView,
  className,
}: {
  /** Runs over the line, or null while the ensemble is not loaded yet. */
  above: number | null;
  total: number;
  thresholdMm: number;
  defaultView: GaugeView;
  className?: string;
}) {
  const [view, setView] = useState<GaugeView>(defaultView);
  const [spin, setSpin] = useState(0);
  const [resetKey, setResetKey] = useState(0);
  const fromView = usePreviousView(defaultView);
  const count = above ?? 0;

  const caption =
    above === null
      ? `The gauge fills once the ${total} forecast runs for your venue and day are counted.`
      : `${capital(countInWords(above))} of ${total} runs put more than ${thresholdMm} mm on this cell, so the gauge is ${pct(total > 0 ? above / total : 0)} full.`;

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <GaugeSlot
        above={count}
        total={total}
        tone="ground"
        view={view}
        fromView={fromView}
        spin={spin}
        resetKey={resetKey}
        label={above === null ? "Rain gauge, empty until the forecast runs load" : `Rain gauge: ${above} of ${total} forecast runs above ${thresholdMm} mm`}
      />
      <p className="text-base leading-snug">{caption}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" aria-pressed={view === "close"} onClick={() => setView((v) => (v === "close" ? "overview" : "close"))}>
          {view === "close" ? "Step back to the overview" : "Move in close"}
        </Button>
        <TurnButtons
          onAccent={false}
          onTurn={(d) => setSpin((s) => s + d)}
          onReset={() => {
            setSpin(0);
            setView(defaultView);
            setResetKey((k) => k + 1);
          }}
        />
      </div>
    </div>
  );
}
