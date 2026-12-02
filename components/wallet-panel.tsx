"use client";

import { HyetraWalletProvider } from "@/components/wallet-provider";
import { WalletStatus, type WalletStatusProps } from "@/components/wallet-status";
import { PUBLIC_DEVNET_ENDPOINT } from "@/lib/wallet-state";

/**
 * The wallet box with its own wallet-adapter context. It is the only consumer of
 * useWallet, so the provider lives here instead of in the root layout. Loaded only in
 * the browser through components/wallet-slot.tsx: @solana/wallet-adapter-react pulls
 * @solana/web3.js, and keeping it out of server rendering keeps every server-rendered
 * route free of that package (a load failure there answered HTTP 500 on live routes).
 */
export function WalletPanel(props: WalletStatusProps) {
  return (
    <HyetraWalletProvider endpoint={PUBLIC_DEVNET_ENDPOINT}>
      <WalletStatus {...props} />
    </HyetraWalletProvider>
  );
}
