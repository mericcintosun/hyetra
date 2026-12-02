"use client";

import { ErrorState } from "@/components/state-blocks";

// No error text or stack reaches the visitor; reset() retries the segment.
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-24 sm:px-8">
      <ErrorState
        title="Something went wrong on our side."
        hint="The forecast or the devnet read may have timed out. Nothing was charged. Try again."
        onRetry={reset}
      />
    </div>
  );
}
