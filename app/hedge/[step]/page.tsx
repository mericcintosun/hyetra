import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HedgeFlow } from "@/components/hedge-flow";
import { getAdapter } from "@/lib/adapter";
import { shortcutsFrom } from "@/lib/data";
import { FLOW_STEPS, isStep, parseFlow } from "@/lib/flow";

type Params = Promise<{ step: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

export function generateStaticParams() {
  return FLOW_STEPS.map((s) => ({ step: s.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { step } = await params;
  const meta = FLOW_STEPS.find((s) => s.slug === step);
  return { title: meta ? `${meta.label}: price a rain hedge` : "Price a rain hedge" };
}

export default async function HedgeStepPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { step } = await params;
  if (!isStep(step)) notFound();
  const sp = await searchParams;
  const initial = parseFlow(sp);
  // Seed venues become one tap shortcuts; the first five markets, read through the adapter seam.
  const adapter = getAdapter();
  const venueShortcuts = shortcutsFrom(await adapter.listMarkets());
  // Keyed by step and query so browser back and forward restore exactly what the URL holds.
  // Only the derived mode string reaches the client component, never config or the adapter.
  return <HedgeFlow key={`${step}?${JSON.stringify(sp)}`} step={step} initial={initial} venueShortcuts={venueShortcuts} adapterMode={adapter.mode} />;
}
