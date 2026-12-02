"use client";

import { ErrorState } from "@/components/state-blocks";

export default function AboutError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-24 sm:px-8">
      <ErrorState title="The method page did not load." hint="The live devnet read failed. Try again in a moment." onRetry={reset} />
    </div>
  );
}
