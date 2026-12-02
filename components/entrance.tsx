"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Set by RouteWipe after the first page has hydrated. React runs child effects before
 * parent effects, so on the first load every Entrance sees `false` and leaves the server
 * HTML exactly as it arrived (visible, in place). After that, an Entrance that mounts on a
 * client navigation plays the M2 slide.
 */
let navigatedOnClient = false;

export function markHydrated() {
  navigatedOnClient = true;
}

export function hasNavigatedOnClient() {
  return navigatedOnClient;
}

/**
 * M2 entrance (IDENTITY.md): each direct child slides from translateX(-24px) with a fade,
 * cubic-bezier(0.19, 1, 0.22, 1), 550ms, staggered by nth-child in app/globals.css.
 * The class is added after mount, never in server HTML, and the reduced motion block in
 * globals.css turns the animation off.
 */
export function Entrance({ children, className, as: Tag = "div" }: { children: ReactNode; className?: string; as?: "div" | "section" | "header" }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (navigatedOnClient) ref.current?.classList.add("hyetra-slide");
  }, []);
  return (
    <Tag ref={ref as never} className={cn(className)}>
      {children}
    </Tag>
  );
}
