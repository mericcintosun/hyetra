"use client";

import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";

/**
 * Wallet context for the whole app. Wallet Standard wallets (Phantom, Solflare)
 * register themselves, so `wallets` stays empty and no wallet package is bundled.
 * No auto connect: the demo path never shows a connect screen. The endpoint comes
 * in as a prop; this file reads no env.
 */
export function HyetraWalletProvider({ endpoint, children }: { endpoint: string; children: React.ReactNode }) {
  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={[]} autoConnect={false}>
        {children}
      </WalletProvider>
    </ConnectionProvider>
  );
}
