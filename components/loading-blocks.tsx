import { cn } from "@/lib/utils";

/** Flat SURFACE placeholder block. Sharp corners, token colors only, no animation. */
export function Block({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-none bg-surface", className)} />;
}

/** Shared frame for loading.tsx files: a status line for screen readers, then blocks. */
export function LoadingFrame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div>{children}</div>
    </div>
  );
}

/** `/` while the market list loads. */
export function HomeSkeleton() {
  return (
    <LoadingFrame label="Loading the open rain markets">
      <Block className="h-14 w-full max-w-2xl" />
      <Block className="mt-6 h-6 w-full max-w-xl" />
      <div className="mt-12 flex flex-col gap-6 lg:flex-row">
        <Block className="h-72 lg:w-1/2" />
        <div className="h-72 bg-primary lg:w-1/2" aria-hidden />
      </div>
    </LoadingFrame>
  );
}

/** `/hedge/[step]` while a step loads. */
export function HedgeSkeleton() {
  return (
    <LoadingFrame label="Loading this step of the hedge">
      <div className="flex flex-wrap gap-1">
        <Block className="h-9 w-20" />
        <Block className="h-9 w-20" />
        <Block className="h-9 w-24" />
        <Block className="h-9 w-20" />
      </div>
      <div className="mt-14 flex flex-col gap-14 lg:flex-row">
        <div className="lg:w-[52%]">
          <Block className="h-4 w-28" />
          <Block className="mt-4 h-14 w-full max-w-lg" />
          <Block className="mt-10 h-14 w-full" />
        </div>
        <Block className="h-80 lg:w-[48%]" />
      </div>
    </LoadingFrame>
  );
}

/** `/hedge/board` while the market list and the ensemble recounts load (inside the page, under the progress nav). */
export function BoardSkeleton() {
  return (
    <div role="status" aria-live="polite" className="mt-10">
      <span className="sr-only">Counting the ensemble runs for every open market</span>
      <Block className="h-6 w-full max-w-xl" />
      <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Block className="h-72" />
        <Block className="h-72" />
        <Block className="h-72" />
      </div>
    </div>
  );
}

/** `/result/[id]` while the market, the observation and the balance load. */
export function ResultSkeleton() {
  return (
    <LoadingFrame label="Loading the market and its settlement proof">
      <Block className="h-14 w-full max-w-2xl" />
      <Block className="mt-6 h-7 w-28" />
      <Block className="mt-6 h-20 w-full max-w-3xl" />
      <div className="mt-12 flex flex-col gap-10 lg:flex-row">
        <Block className="aspect-[4/3] lg:w-1/2" />
        <div className="space-y-4 lg:w-1/2">
          <Block className="h-6 w-full" />
          <Block className="h-6 w-5/6" />
          <Block className="h-6 w-4/6" />
          <Block className="h-6 w-5/6" />
        </div>
      </div>
    </LoadingFrame>
  );
}

/** `/about` while the devnet read runs. */
export function AboutSkeleton() {
  return (
    <LoadingFrame label="Loading the method page and a devnet read">
      <Block className="h-14 w-full max-w-2xl" />
      <Block className="mt-6 h-16 w-full max-w-3xl" />
      <div className="mt-14 grid gap-6 md:grid-cols-2">
        <Block className="h-48" />
        <Block className="h-48" />
        <Block className="h-48" />
        <Block className="h-48" />
      </div>
    </LoadingFrame>
  );
}
