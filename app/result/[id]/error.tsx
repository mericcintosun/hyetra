"use client";

import { ErrorState } from "@/components/state-blocks";

// The result page reads Open-Meteo and devnet; either may time out.
export default function ResultError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-24 sm:px-8">
      <ErrorState
        title="This result did not load."
        hint="The observation or the devnet read took too long. The market address and signatures are in the link, so a retry shows the same result."
        onRetry={reset}
      />
    </div>
  );
}
