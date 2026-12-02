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
- **Helius.** Every server read and every demo signer transaction goes through `HELIUS_RPC_URL` when it is set (`lib/config.ts`, used by `lib/solana.ts`). The key stays on the server. The public devnet endpoint returns 429s on market lists, and a demo can't afford that.
- **Open-Meteo** (keyless): Geocoding, Ensemble and Forecast/Archive APIs, called for real from the browser and the server.

## Tech stack

Next.js 15 (App Router), React 19, TypeScript 5 (strict), Tailwind CSS 4, shadcn-style primitives, three 0.187 with React Three Fiber 9 and drei 10 (the rain gauge on the home page), `@solana/web3.js` 1.98, `@solana/spl-token` 0.4, `@solana/wallet-adapter-react` 0.15 and `@solana/wallet-adapter-base` 0.9 (Wallet Standard detection of Phantom and Solflare), `@pm-amm/sdk` and `@anchor-lang/core` (server only), zod 4, tsx 4 for tests, Open-Meteo APIs, Vercel. The settlement registry in `contracts/` is an Anchor program.

Open source components used: Next.js, React, Tailwind CSS, three.js, React Three Fiber and drei, Radix Slot, class-variance-authority, clsx, tailwind-merge, lucide-react, @solana/web3.js, @solana/spl-token, @solana/wallet-adapter-react, @solana/wallet-adapter-base, @pm-amm/sdk, Anchor (@anchor-lang/core), zod, tsx.

## Quickstart

```bash
npm install
cp .env.example .env.local   # optional: every variable has a working fallback
npm run dev                  # http://localhost:3000
npm test                     # core math, seed price, schema and error tests (node:test through tsx, no network)
npm run proof                # live checks; rewrites the PROOF blocks below; always exits 0
npm run demo:reset           # seed state back to the fixtures before a live demo
```

| Variable | What it does |
| --- | --- |
| `HELIUS_RPC_URL` | Server-only Helius devnet RPC. Without it, the public devnet endpoint is used. |
| `DEMO_SIGNER_SECRET_KEY` | Server-only devnet keypair (JSON byte array) that signs market opens and buys. Without it the app shows sample data. |
| `ADAPTER_MODE` | `real` turns on the pm-AMM adapter when the demo signer is set; anything else keeps the fake adapter. |
| `NEXT_PUBLIC_PMAMM_PROGRAM_ID` | pm-AMM program id. Empty uses the kit id `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`. |
| `NEXT_PUBLIC_PROGRAM_ID` | Hyetra settlement registry, deployed from `contracts/`. |
| `FAUCET_URL`, `EXPLORER_CLUSTER` | Optional. pm-AMM mUSDC faucet and explorer cluster; both default to devnet values. |

Contract: see `contracts/README.md` (`anchor keys sync && anchor build && anchor deploy --provider.cluster devnet`).

## Demo

> Live demo: https://hyetra.vercel.app

### Resetting the demo

```bash
npm run demo:reset
```

It deletes `fixtures/seed-state.json`, runs `scripts/seed.mjs` again (validates `lib/data/seed.json`, rewrites the file, and prints the demo signer's public address or "fake adapter mode, no signer"), then says what the audience will see: the seed markets, and a new market address for every `/hedge/cover` click.

On chain, reset is a no-op by design. Every open creates a fresh market address, and the settled market the demo claims on (`alsancak-harbour-fair`) is fixture data, so stale devnet state cannot change what the audience sees. The only prerequisite is a funded signer: about 0.5 devnet SOL from https://faucet.solana.com or `solana airdrop 2 <ADDRESS> --url devnet`. mUSDC comes from the pm-AMM faucet automatically when the signer holds less than 500.

## Proof

Written by `npm run proof` from real calls. Each block says when it ran, or why it did not.

**Ensemble** (Open-Meteo, Göreme, three days out, 5 mm line)

<!-- PROOF:BEGIN ensemble -->
Run 2026-12-02T09:57:43Z. Open-Meteo Ensemble (ecmwf_ifs025) for Göreme, Nevşehir, Türkiye (38.643, 34.829) on 2026-12-05: 51 members, 0 above 5 mm, share 0%, seed price 2.0%. Latency 285 ms.
<!-- PROOF:END ensemble -->

**Devnet** (slot and pm-AMM program check)

<!-- PROOF:BEGIN devnet -->
Run 2026-12-02T09:57:43Z. Through public devnet: slot 528626987. pm-AMM program GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y is executable. Latency 228 ms.
<!-- PROOF:END devnet -->

**Market** (one real pm-AMM open and a 5 USDC YES buy, signed by the devnet demo signer)

<!-- PROOF:BEGIN market -->
Not run in this build: DEMO_SIGNER_SECRET_KEY is not configured.
<!-- PROOF:END market -->

## Status, honestly

- Real now: venue search, the 51 run ensemble, the probability, the pm-AMM quote math, the observed rainfall read, and devnet reads.
- Real now when `ADAPTER_MODE=real` and the demo signer is funded: **opening the market and buying YES** on Solana devnet through `@pm-amm/sdk` (`lib/adapter-real.ts`). The server counts the ensemble again, opens the market at that share (19 of 51 runs over 5 mm opens at 37%), and the result page shows the market address, both signatures and explorer links. The signer is a server-held devnet key labelled "Devnet demo signer"; visitors need no wallet yet.
- Claim: real on devnet for a market address that is resolved on chain (balance read before and after); for seed markets, unresolved markets or a failed call it falls back to a simulated claim, and the panel says so. The demo's settled market is a seed record, so its claim is simulated.
- Seed data now: **resolve**. Settled markets read their outcome from `lib/data/seed.json`; the resolver script comes later.
- Wallets: Phantom or Solflare can connect (Wallet Standard) and are shown as the organizer, but in this build the devnet demo signer signs every transaction. Browser signing is the next step.
- Open, buy and claim carry an idempotency key, so a double click or a retry runs once per server instance.
- Without a funded demo signer the whole flow runs on the fake adapter and every page says it is showing sample data.
- Settlement is trust based. A resolver holding the market authority key will read Open-Meteo. Every settlement links its raw response.

## What we would build next

- Browser signing, so the connected organizer wallet signs the open and the buy, then a real resolve on devnet, then a few small markets on mainnet.
- A resolver that runs in GitHub Actions and writes the observation hash to the registry program.
- An LP view showing fee income per market and how L_eff changes as each market gets closer to its date.
- Alerts when the forecast moves away from the market price, for traders who take the other side.

## AI use

> **AI use disclosure (adjust per hackathon rules).** We used AI coding assistants for scaffolding and boilerplate. Architecture, product decisions, and final code review are our own.
