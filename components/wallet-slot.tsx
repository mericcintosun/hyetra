"use client";

import dynamic from "next/dynamic";
import type { WalletStatusProps } from "@/components/wallet-status";

/**
 * Browser-only wallet box (see components/wallet-panel.tsx for why). The server HTML
 * holds a same-sized quiet placeholder, so the layout does not shift when it loads.
 */
export const WalletSlot = dynamic<WalletStatusProps>(() => import("@/components/wallet-panel").then((m) => m.WalletPanel), {
  ssr: false,
  loading: () => (
    <div className="mt-6 rounded-none bg-surface p-4 text-sm leading-relaxed text-muted-foreground" aria-hidden>
      <p className="text-xs font-bold uppercase tracking-[0.12em]">Wallet</p>
      <p className="mt-2">Connecting a wallet is optional.</p>
    </div>
  ),
});
