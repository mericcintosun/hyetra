"use client";

import { Component, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SceneSlot } from "@/components/scene-slot";
import type { GaugePalette } from "@/components/rain-gauge-canvas";
import type { RainMarket } from "@/lib/types";
import { cn } from "@/lib/utils";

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
  return { ink: v("--foreground"), ground: v("--background"), surface: v("--surface"), line: v("--border"), accent: v("--accent") };
}

const pct = (p: number) => `${Math.round(p * 100)}%`;

/**
 * Signature interaction 1 (K6): one orbitable rain gauge built from primitives.
 * The water level is the selected seed market's ensemble probability and the ring
 * holds one marker per ensemble member, raised and inked when that run rains past
 * the threshold. Picking another venue refills the gauge.
 */
export function RainGaugeStage({ markets: openMarkets }: { markets: RainMarket[] }) {
  const [selectedId, setSelectedId] = useState(openMarkets[0]?.id ?? "");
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

  const m = openMarkets.find((x) => x.id === selectedId) ?? openMarkets[0];
  if (!m) {
    return (
      <div className="flex flex-col gap-6">
        <GaugeFallback />
        <div className="bg-background p-5 sm:p-6">
          <p className="text-lg leading-snug">No open market to fill the gauge yet. Price a hedge and yours fills it first.</p>
          <Link href="/hedge/venue" className="mt-3 inline-block text-sm font-semibold underline decoration-primary decoration-2 underline-offset-4">
            Price a hedge
          </Link>
        </div>
      </div>
    );
  }
  const p = m.membersAbove / m.members;

  return (
    <div className="flex flex-col gap-6">
      <div className="relative aspect-[4/3] w-full touch-pan-y" aria-label={`Rain gauge for ${m.city}: ${m.membersAbove} of ${m.members} forecast runs above ${m.thresholdMm} mm`} role="img">
        {palette && webgl ? (
          <GaugeBoundary>
            <RainGaugeCanvas probability={p} members={m.members} membersAbove={m.membersAbove} palette={palette} reducedMotion={reducedMotion} />
          </GaugeBoundary>
        ) : (
          <GaugeFallback />
        )}
      </div>

      <div className="bg-background p-5 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
          {m.venue}, {m.city} on {m.date}
        </p>
        <p className="mt-3 text-lg leading-snug">
          <strong className="font-display text-3xl">{m.membersAbove}</strong> of {m.members} ensemble runs put more than {m.thresholdMm} mm on this cell, so the market opened at{" "}
          <strong>{pct(p)}</strong>. It trades at <strong>{pct(m.marketPrice)}</strong> now.
        </p>
        <Link href={`/result/${m.id}`} className="mt-3 inline-block text-sm font-semibold underline decoration-primary decoration-2 underline-offset-4">
          Open the {m.city.split(",")[0]} market
        </Link>
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Pick a seed venue">
        {openMarkets.slice(0, 6).map((x) => (
          <Button
            key={x.id}
            size="sm"
            variant={x.id === m.id ? "secondary" : "ghost"}
            aria-pressed={x.id === m.id}
            onClick={() => setSelectedId(x.id)}
            className={cn(x.id === m.id && "bg-foreground text-background hover:bg-foreground")}
          >
            {x.city.split(",")[0]}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Drag the gauge to orbit it. Each marker on the ring is one forecast run.</p>
    </div>
  );
}
