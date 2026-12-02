"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

// No error text or stack reaches the visitor; reset() retries the segment.
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-5 py-24 text-center sm:px-8">
      <h2 className="text-2xl sm:text-3xl">Something went wrong on our side.</h2>
      <p className="text-muted-foreground">The forecast or the devnet read may have timed out. Try again, or go back to the start.</p>
      <div className="flex flex-wrap justify-center gap-4">
        <Button onClick={() => reset()}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </div>
  );
}
