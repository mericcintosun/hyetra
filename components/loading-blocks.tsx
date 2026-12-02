import { cn } from "@/lib/utils";

/** Flat SURFACE placeholder block. Sharp corners, token colors only. */
export function Block({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-none bg-surface", className)} />;
}

/** Shared frame for loading.tsx files: a status line for screen readers, then blocks. */
export function LoadingFrame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="hyetra-enter">{children}</div>
    </div>
  );
}
