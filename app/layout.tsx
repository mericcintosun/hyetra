import type { Metadata } from "next";
import { Manrope, Unbounded } from "next/font/google";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const unbounded = Unbounded({ subsets: ["latin"], display: "swap", variable: "--font-unbounded" });
const manrope = Manrope({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-manrope" });

export const metadata: Metadata = {
  title: "Hyetra: rain hedges for outdoor events, priced by the forecast",
  description:
    "Pick your venue, your date and a rain threshold. Hyetra prices the hedge from 51 ensemble weather runs, opens a pm-AMM market on Solana, and settles it on the observed rainfall.",
  metadataBase: new URL("https://hyetra.vercel.app"),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${unbounded.variable} ${manrope.variable}`}>
      <body className="min-h-screen antialiased">
        <SiteHeader />
        <main>{children}</main>
        <footer className="mt-32 border-t border-border">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p>Hyetra runs on Solana devnet. Forecasts and observations from Open-Meteo. Not insurance.</p>
            <div className="flex gap-6 font-semibold text-foreground">
              <Link href="/hedge/venue" className="hover:underline">Price a hedge</Link>
              <Link href="/about" className="hover:underline">Method</Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
