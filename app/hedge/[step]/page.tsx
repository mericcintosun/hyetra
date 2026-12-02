import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HedgeFlow } from "@/components/hedge-flow";
import { FLOW_STEPS, isStep, parseFlow } from "@/lib/flow";

type Params = Promise<{ step: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

export function generateStaticParams() {
  return FLOW_STEPS.map((s) => ({ step: s.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { step } = await params;
  const meta = FLOW_STEPS.find((s) => s.slug === step);
  return { title: meta ? `${meta.label}: price a rain hedge | Hyetra` : "Hyetra" };
}

export default async function HedgeStepPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { step } = await params;
  if (!isStep(step)) notFound();
  const sp = await searchParams;
  const initial = parseFlow(sp);
  // Keyed by step and query so browser back and forward restore exactly what the URL holds.
  return <HedgeFlow key={`${step}?${JSON.stringify(sp)}`} step={step} initial={initial} />;
}
