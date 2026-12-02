"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  /** True when the current path belongs to this item. */
  match: (path: string) => boolean;
}

/** Main nav links. Marks the route you are on with aria-current and a solid accent block. */
export function HeaderNav({ lastSettledId }: { lastSettledId: string | null }) {
  const pathname = usePathname() ?? "/";

  const items: NavItem[] = [
    { href: "/hedge/venue", label: "Price a hedge", match: (p) => p.startsWith("/hedge") },
    { href: "/#markets", label: "Open markets", match: () => false },
    ...(lastSettledId
      ? [{ href: `/result/${lastSettledId}`, label: "Last settlement", match: (p: string) => p === `/result/${lastSettledId}` }]
      : []),
    { href: "/about", label: "Method", match: (p) => p === "/about" },
  ];

  return (
    <nav aria-label="Main" className="flex items-center gap-1 overflow-x-auto text-sm font-semibold">
      {items.map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "whitespace-nowrap px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active ? "bg-primary text-primary-foreground" : "hover:bg-foreground hover:text-background"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
