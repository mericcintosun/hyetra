"use client";

import { ErrorState } from "@/components/state-blocks";

// A step failed to render. The answers are in the URL, so reset() loses nothing.
export default function HedgeError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-24 sm:px-8">
      <ErrorState
        title="This step did not load."
        hint="Your venue, date and threshold are kept in the address bar. Try again and the step reloads with them."
        onRetry={reset}
      />
    </div>
  );
}
