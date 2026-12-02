import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { HeaderNav } from "@/components/header-nav";

// HEADER row of IDENTITY.md: solid ground, border-b in LINE, sticky.
// The one brand mark lives inside the brand link; the nav is a small client child
// so it can read the current path for aria-current.
export function SiteHeader({ lastSettledId }: { lastSettledId: string | null }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-3 font-display text-lg tracking-tight">
          <BrandMark size={30} />
          Hyetra
        </Link>
        <HeaderNav lastSettledId={lastSettledId} />
      </div>
    </header>
  );
}
