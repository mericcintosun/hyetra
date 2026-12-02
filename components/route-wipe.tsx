"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { markHydrated } from "@/components/entrance";

/**
 * Route transition along the L7 diagonal: on every client navigation the main area
 * replays the hyetra-wipe clip-path keyframe from app/globals.css. The first load is
 * left alone (server HTML stays fully visible), and reduced motion disables the keyframe.
 */
export function RouteWipe({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      markHydrated();
      return;
    }
    const el = ref.current;
    if (!el) return;
    el.classList.remove("hyetra-wipe");
    // Force a style flush so the same keyframe plays again on the next route.
    void el.offsetWidth;
    el.classList.add("hyetra-wipe");
  }, [pathname]);

  return <div ref={ref}>{children}</div>;
}
