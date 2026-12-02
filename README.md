# Hyetra

**Rain hedges for outdoor events, priced by the forecast and settled by the rain that fell.** An organizer picks a venue, a date and a rain threshold, and buys cover on a pm-AMM market on Solana.

Hyetra turns one venue, one date and one rain line into a market. It counts how many of the 51 ECMWF ensemble runs put more rain than the line on that venue's grid cell, opens the market at that share (19 of 51 runs over 5 mm opens at 37%), quotes what 400 USDC of cover costs, and settles on the daily total Open-Meteo observed. The demo path is written down step by step in `DEMO.md`.

## The problem

Say you are running a 140 guest garden wedding outside Göreme on 13 December. If more than 5 mm of rain falls that day, you pay about 400 USDC for a tent and lost deposits. Nobody will sell you cover for that.

Event cancellation insurance is rarely sold close to the date. Parametric rain products exist, but they go through brokers and insurers who set the price privately. Weather prediction markets exist too, but the platform picks the cities and the stations. There is no market for a vineyard terrace's grid cell. So small organizers (weddings, street markets, 300 person festivals) either carry the whole risk or book a tent days early, just in case.

## The solution

Hyetra lets the organizer open that market themselves.

1. **Venue.** Open-Meteo geocoding pins the coordinates, and Hyetra shows the roughly 25 km forecast grid cell that will both price and settle the market.
2. **Date.** Hyetra pulls the 51 run ECMWF ensemble from the Open-Meteo Ensemble API and sums each run's hourly rain over the local day.
3. **Threshold.** The share of runs above your line is the probability. 19 of 51 runs above 5 mm means the market opens at 37%.
4. **Cover.** Enter your loss. The pm-AMM math quotes how much YES you need, what it costs, the average fill and the price impact. You buy, and if it rains past the line, each YES redeems for 1 USDC.

After the day ends, a resolver reads the observed daily total from Open-Meteo and calls `resolveMarket`. The result page shows the exact URL and the raw JSON it read. On the other side of every hedge are traders who think the forecast is wrong, and LPs earning fees.

## How it uses the sponsor tech

- **pm-AMM by PREDICT (core).** Each venue and date is one binary pm-AMM market, opened as a custom seed market at the ensemble probability. We chose the dynamic pm-AMM on purpose: its liquidity shrinks as `L0 * sqrt(T - t)`. That matches a rain forecast for a fixed day, which sharpens as the day gets closer. With LMSR or constant product, LPs lose most of their money in the last days. With the pm-AMM, expected LP loss stays uniform. Quotes are computed client side with the same invariant (`lib/pmamm.ts`).
- **Solana.** One market per venue per day only works if opening it costs a fraction of a cent. A 5 USDC hedge cannot carry a 3 USDC fee. Markets, trades, settlement and claims run on chain. A small Anchor program (`contracts/`) records each market's grid cell, date, threshold, seed probability, observed rainfall and a hash of the Open-Meteo response.
- **Helius.** Every read goes through `NEXT_PUBLIC_HELIUS_RPC_URL` when it is set (`lib/solana.ts`). The public devnet endpoint returns 429s on market lists, and a demo can't afford that.
- **Open-Meteo** (keyless): Geocoding, Ensemble and Forecast/Archive APIs, called for real from the browser and the server.

## Tech stack

Next.js 15 (App Router), TypeScript, Tailwind CSS v4, shadcn-style primitives, React Three Fiber (the rain gauge on the home page), `@solana/web3.js`, Anchor 0.30, Open-Meteo APIs, Vercel.

Open source components used: Next.js, React, Tailwind CSS, three.js, React Three Fiber and drei, Radix Slot, class-variance-authority, lucide-react, @solana/web3.js, Anchor.

## Quickstart

```bash
npm install
cp .env.example .env.local   # optional: every variable has a working fallback
npm run dev                  # http://localhost:3000
```

| Variable | What it does |
| --- | --- |
| `NEXT_PUBLIC_HELIUS_RPC_URL` | Helius devnet RPC. Without it, the public devnet endpoint is used. |
| `NEXT_PUBLIC_PMAMM_PROGRAM_ID` | pm-AMM program id, so `/about` checks that the program is live. |
| `NEXT_PUBLIC_PROGRAM_ID` | Hyetra settlement registry, deployed from `contracts/`. |

Contract: see `contracts/README.md` (`anchor keys sync && anchor build && anchor deploy --provider.cluster devnet`).

## Demo

> Live demo: https://hyetra.vercel.app

## Status, honestly

- Real today: venue search, the 51 run ensemble, the probability, the pm-AMM quote math, the observed rainfall proof, and devnet reads.
- Simulated today: opening the market, the YES buy and the claim. They go through three adapter functions in `lib/pmamm.ts` and the UI labels them as simulated. Wiring the pm-AMM SDK and a wallet replaces those three functions.
- Settlement is trust based. A resolver holding the market authority key reads Open-Meteo. Every settlement links its raw response.

## What we would build next

- Wallet connect and the pm-AMM SDK for real market creation, swaps and claims on devnet, then a few small markets on mainnet.
- A resolver that runs in GitHub Actions and writes the observation hash to the registry program.
- An LP view showing fee income per market and how L_eff changes as each market gets closer to its date.
- Alerts when the forecast moves away from the market price, for traders who take the other side.

## AI use

> **AI use disclosure (adjust per hackathon rules).** We used AI coding assistants for scaffolding and boilerplate. Architecture, product decisions, and final code review are our own.
