"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Error state with a retry. Flat SURFACE block, sharp corners, no border. The retry
 * calls `onRetry` (reset() in error.tsx, or the same fetch again inside a step).
 */
export function ErrorState({
  title,
  hint,
  onRetry,
  retryLabel = "Try again",
  className,
}: {
  title: string;
  hint: string;
  onRetry: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <div role="alert" className={cn("rounded-none bg-surface p-6 sm:p-8", className)}>
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-bad">Something failed</p>
      <h2 className="mt-3 font-display text-2xl leading-tight sm:text-3xl">{title}</h2>
      <p className="mt-3 max-w-[60ch] leading-relaxed text-muted-foreground">{hint}</p>
      <Button className="mt-6" onClick={() => onRetry()}>
        {retryLabel}
      </Button>
    </div>
  );
}

/**
 * Empty state with one call to action, a link styled as a Button. An optional
 * retry sits next to it when the empty answer may change on a second try.
 */
export function EmptyState({
  title,
  body,
  href,
  cta,
  onRetry,
  retryLabel = "Try again",
  className,
}: {
  title: string;
  body: string;
  href: string;
  cta: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn("rounded-none bg-surface p-6 sm:p-8", className)}>
      <h2 className="font-display text-2xl leading-tight sm:text-3xl">{title}</h2>
      <p className="mt-3 max-w-[60ch] leading-relaxed text-muted-foreground">{body}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild>
          <Link href={href}>{cta}</Link>
        </Button>
        {onRetry && (
          <Button variant="outline" onClick={() => onRetry()}>
            {retryLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
