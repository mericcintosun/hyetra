"use client";

import "./globals.css";
import { ErrorState } from "@/components/state-blocks";

// Last boundary: renders only when the root layout itself fails. Without it the
// platform answers with a bare "500 Internal Server Error" page. No error text or
// stack reaches the visitor; reset() retries the render.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <main className="mx-auto max-w-3xl px-5 py-24 sm:px-8">
          <p className="font-display text-2xl">Hyetra</p>
          <ErrorState
            className="mt-10"
            title="This page did not load."
            hint="The forecast or the devnet read may have timed out. Nothing was charged. Try again."
            onRetry={reset}
          />
        </main>
      </body>
    </html>
  );
}
