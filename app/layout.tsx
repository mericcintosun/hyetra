import type { Metadata } from "next";
import { Manrope, Unbounded } from "next/font/google";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { HyetraWalletProvider } from "@/components/wallet-provider";
import { getAdapter } from "@/lib/adapter";
import { PMAMM_PROGRAM_ID, REGISTRY_PROGRAM_ID, SOURCE_URL } from "@/lib/config";
import { explorerUrl } from "@/lib/solana";
import { PUBLIC_DEVNET_ENDPOINT } from "@/lib/wallet-state";
import "./globals.css";

const unbounded = Unbounded({ subsets: ["latin"], display: "swap", variable: "--font-unbounded" });
const manrope = Manrope({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-manrope" });

const SITE_URL = "https://hyetra.vercel.app";
const TITLE = "Hyetra: rain cover, priced by forecast";
// About 137 characters (under 160): the problem (rain costs organizers money, nobody sells cover) and the fix.
const DESCRIPTION =
  "Rain can cost an outdoor event its deposits, and nobody sells cover. Hyetra prices it from 51 forecast runs as a pm-AMM market on Solana.";

export const metadata: Metadata = {
  title: { default: TITLE, template: "%s | Hyetra" },
  description: DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  applicationName: "Hyetra",
  // app/icon.svg and app/opengraph-image.tsx are file conventions: Next adds the icon link and og:image / twitter:image from them.
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: "Hyetra",
    url: SITE_URL,
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let lastSettledId: string | null = null;
  try {
    const all = await getAdapter().listMarkets();
    lastSettledId = all.find((m) => m.status !== "open")?.id ?? null;
  } catch {
    lastSettledId = null;
  }
  return (
    <html lang="en" className={`${unbounded.variable} ${manrope.variable}`}>
      <body className="min-h-screen antialiased">
        <SiteHeader lastSettledId={lastSettledId} />
        <HyetraWalletProvider endpoint={PUBLIC_DEVNET_ENDPOINT}>
          <main>{children}</main>
        </HyetraWalletProvider>
        <footer className="mt-32 border-t border-border">
          <div className="mx-auto flex max-w-7xl flex-col gap-10 px-5 py-10 text-sm text-muted-foreground sm:px-8 lg:flex-row lg:justify-between">
            <div className="max-w-[60ch] space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-foreground">About</p>
              <p>Hyetra runs on Solana devnet. Forecasts and observations from Open-Meteo. Settlement is seed data in this build. Not insurance.</p>
              <div className="flex flex-wrap gap-x-6 font-semibold text-foreground">
                <Link href="/hedge/venue" className="flex min-h-11 items-center hover:underline">Price a hedge</Link>
                <Link href="/hedge/board" className="flex min-h-11 items-center hover:underline">Market board</Link>
                <Link href="/about" className="flex min-h-11 items-center hover:underline">Method</Link>
              </div>
            </div>
            <dl className="min-w-0 max-w-full space-y-3 lg:max-w-[34rem]">
              <dt className="text-xs font-bold uppercase tracking-[0.12em] text-foreground">Security</dt>
              <dd>Chain: Solana devnet</dd>
              <dd className="break-all">
                pm-AMM program:{" "}
                <a href={explorerUrl(PMAMM_PROGRAM_ID)} target="_blank" rel="noopener noreferrer" title={PMAMM_PROGRAM_ID} className="text-foreground underline decoration-primary decoration-2 underline-offset-4">
                  {PMAMM_PROGRAM_ID}
                </a>
              </dd>
              <dd className="break-all">
                Registry program:{" "}
                {REGISTRY_PROGRAM_ID ? (
                  <a href={explorerUrl(REGISTRY_PROGRAM_ID)} target="_blank" rel="noopener noreferrer" title={REGISTRY_PROGRAM_ID} className="text-foreground underline decoration-primary decoration-2 underline-offset-4">
                    {REGISTRY_PROGRAM_ID}
                  </a>
                ) : (
                  "not deployed yet"
                )}
              </dd>
              <dd>Wallet: connect only, never asked to sign. Devnet transactions are signed by a server-held demo signer.</dd>
              <dd>
                <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-primary decoration-2 underline-offset-4">
                  Source on GitHub
                </a>
              </dd>
            </dl>
          </div>
        </footer>
      </body>
    </html>
  );
}
