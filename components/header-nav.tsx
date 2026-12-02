"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  /** True when the current path belongs to this item. */
  match: (path: string) => boolean;
}

/**
 * Main nav. From md up: inline links. Below md: a disclosure button (aria-expanded,
 * aria-controls) that opens a panel listing every demo route. The route you are on
 * gets aria-current and a solid accent block. Touch targets are at least 44 px.
 */
export function HeaderNav({ lastSettledId }: { lastSettledId: string | null }) {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const panelId = useId();

  // Close the mobile panel after navigating.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const items: NavItem[] = [
    { href: "/hedge/venue", label: "Price a hedge", match: (p) => p.startsWith("/hedge") && p !== "/hedge/board" },
    { href: "/hedge/board", label: "Market board", match: (p) => p === "/hedge/board" },
    ...(lastSettledId
      ? [{ href: `/result/${lastSettledId}`, label: "Last settlement", match: (p: string) => p === `/result/${lastSettledId}` }]
      : []),
    { href: "/about", label: "Method", match: (p) => p === "/about" },
  ];

  const linkClass = (active: boolean) =>
    cn(
      "flex min-h-11 items-center whitespace-nowrap px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      active ? "bg-primary text-primary-foreground" : "hover:bg-foreground hover:text-background"
    );

  return (
    <>
      <nav aria-label="Main" className="hidden items-center gap-1 text-sm font-semibold md:flex">
        {items.map((item) => {
          const active = item.match(pathname);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={linkClass(active)}>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        className="flex min-h-11 items-center gap-2 px-3 text-sm font-semibold hover:bg-foreground hover:text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? "Close" : "Menu"}
        <span aria-hidden className="flex w-4 flex-col gap-1">
          <span className="block h-0.5 w-full bg-current" />
          <span className="block h-0.5 w-full bg-current" />
        </span>
      </button>

      <nav
        id={panelId}
        aria-label="Main, small screens"
        hidden={!open}
        className="absolute inset-x-0 top-full border-b border-border bg-background md:hidden"
      >
        <ul className="mx-auto flex max-w-7xl flex-col px-5 py-3 text-base font-semibold sm:px-8">
          {items.map((item) => {
            const active = item.match(pathname);
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? "page" : undefined} className={linkClass(active)}>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
