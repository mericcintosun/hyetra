import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { settledMarkets } from "@/lib/data";

const lastSettled = settledMarkets[0];

const nav = [
  { href: "/hedge/venue", label: "Price a hedge" },
  { href: "/#markets", label: "Open markets" },
  { href: `/result/${lastSettled.id}`, label: "Last settlement" },
  { href: "/about", label: "Method" },
];

// HEADER row of IDENTITY.md: solid ground, border-b in LINE, sticky.
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3 font-display text-lg tracking-tight">
          <BrandMark size={30} />
          Hyetra
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 overflow-x-auto text-sm font-semibold">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap px-3 py-2 underline-offset-8 hover:bg-primary hover:text-primary-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
