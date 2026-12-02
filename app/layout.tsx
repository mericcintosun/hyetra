import type { Metadata } from "next";
import { Manrope, Unbounded } from "next/font/google";
import Link from "next/link";
import { RouteWipe } from "@/components/route-wipe";
import { SiteHeader } from "@/components/site-header";
import { HyetraWalletProvider } from "@/components/wallet-provider";
import { getAdapter } from "@/lib/adapter";
import { SOURCE_URL } from "@/lib/config";
import { PUBLIC_DEVNET_ENDPOINT } from "@/lib/wallet-state";
import "./globals.css";

const HACKATHON_URL = "https://hackathons.solana.com/hackathons/perps-and-prediction-markets";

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
          <main>
            <RouteWipe>{children}</RouteWipe>
          </main>
        </HyetraWalletProvider>
        <footer className="mt-32 border-t border-border">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
            <p className="text-sm text-muted-foreground">Hyetra runs on Solana devnet with Open-Meteo forecasts; settlement is seed data in this build, and it is not insurance.</p>
            <nav aria-label="Footer">
              <ul className="flex flex-wrap gap-x-6 text-sm font-semibold">
                <li>
                  <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center underline decoration-primary decoration-2 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    Source on GitHub
                  </a>
                </li>
                <li>
                  <a href={HACKATHON_URL} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center underline decoration-primary decoration-2 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    Hackathon
                  </a>
                </li>
                <li>
                  <Link href="/about" className="flex min-h-11 items-center underline decoration-primary decoration-2 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    About
                  </Link>
                </li>
                <li>
                  <Link href="/about#security" className="flex min-h-11 items-center underline decoration-primary decoration-2 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    Security
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
