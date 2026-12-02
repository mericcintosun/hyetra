# Hyetra

**Open-air event organizers get a rain hedge: the price comes from the weather forecast, the payout from observed rainfall.** Nobody sells cover for one garden on one date, so Hyetra counts the 51 ECMWF ensemble runs for that grid cell and opens a pm-AMM market on Solana at that share.

Live: https://hyetra.vercel.app. Start at `/` (DEMO step 1): drag the rain gauge or use Turn left and Turn right, then click "Price my rain hedge". The full 90 second path is in `DEMO.md`.

## Try it in 60 seconds

1. Open https://hyetra.vercel.app. The gauge on the chartreuse block holds the Göreme seed market: 19 of 51 forecast runs over 5 mm, so it opened at 37%. Pick Kadıköy or Lisbon and it refills.
2. Click "Price my rain hedge". On `/hedge/venue`, tap the Göreme shortcut (or search your own town).
3. On `/hedge/date`, pick "In 3 days". The 51 runs are fetched live from Open-Meteo and the gauge in the preview fills.
4. On `/hedge/threshold`, switch between 1, 5 and 10 mm. The count, the price and the gauge change with each tap, and the camera moves in close.
5. On `/hedge/cover`, keep 400 USDC and click "Open market and buy cover". The page says "Devnet demo signer" or "Sample data", then lands on `/result/draft`.
6. Open `/hedge/board` from the header to see every open market's price next to a fresh recount.

## What runs for real on the live URL

The UI names the source of every number in its own words:

- **Real:** venue search, the 51 run ensemble count, the probability, the pm-AMM quote math, the observed rainfall read, devnet reads, and the board recount.
- **"Devnet demo signer":** the market open and the YES buy go to Solana devnet through `@pm-amm/sdk` only when the deployment holds a funded demo signer (`ADAPTER_MODE=real` plus `DEMO_SIGNER_SECRET_KEY`). Without one, the cover step and the result page say **"Sample data"** and no transaction is sent.
- **"Seed data":** settlement outcomes (`status`, `observedMm` in `lib/data/seed.json`) and the market prices of seed markets on the board.
- **"Simulated":** the claim on the seed market `alsancak-harbour-fair`. A claim is real only for a market address resolved on chain.
- Resolution is trust based and authority keyed: pm-AMM outcomes are set by the market authority, there is no oracle, and the resolver script is not built yet.

## How it fits together

```mermaid
flowchart LR
  UI["app/ pages and components"] -->|geocoding, ensemble, observation| W["lib/weather.ts"]
  W --> OM[("Open-Meteo")]
  UI -->|quote math| Q["lib/pmamm.ts"]
  UI -->|POST open, buy, claim| API["app/api/markets/*"]
  API -->|server recount| FS["lib/forecast-seed.ts"]
  FS --> OM
  API --> AR["lib/adapter-real.ts"]
  AR -->|createMarket, swap, claimWinnings| PM[("pm-AMM program on Solana devnet")]
  AR -->|priority fee estimate| H["lib/helius.ts"]
  H --> HR[("Helius RPC")]
  REG["contracts/programs/app (registry, not deployed)"] -.-> PM
```

## The problem

Say you are running a 140 guest garden wedding outside Göreme on 13 December. If more than 5 mm of rain falls that day, you pay about 400 USDC for a tent and lost deposits. Nobody will sell you cover for that.

Event cancellation insurance is rarely sold close to the date. Parametric rain products go through brokers and insurers who set the price privately. Weather prediction markets exist, but the platform picks the cities and the stations. So small organizers (weddings, street markets, 300 person festivals) either carry the whole risk or book a tent days early, just in case.

## How it uses the sponsor tech

- **pm-AMM by PREDICT (core).** Each venue and date is one binary pm-AMM market, opened at the ensemble probability (custom seed first, a standard market pulled to the forecast by its first swap as the fallback). `lib/adapter-real.ts` loads `@pm-amm/sdk` and calls `PmAmmClient.fromProvider`, `send.createMarket` and `send.swap` on every step 5 click in real mode, and `send.claimWinnings` for a market resolved on chain. Without that file the open and the buy fall back to the fake adapter and the UI says "Sample data". The dynamic pm-AMM shrinks liquidity as `L0 * sqrt(T - t)`, which matches a rain forecast for a fixed day: it sharpens as the day gets closer, and expected LP loss stays uniform instead of spiking at the end. The quote shown before the click is our own code with the same invariant (`lib/pmamm.ts`, not the SDK).
- **Helius.** Server reads and demo signer transactions go through `HELIUS_RPC_URL` when it is set. Before each step 5 buy, `lib/helius.ts` calls `getPriorityFeeEstimate` and `lib/adapter-real.ts` prepends a compute unit price instruction when an estimate comes back. `/result/draft` then says "Priority fee 4,200 microlamports (Helius)" with the real number, or "Public devnet RPC, no priority fee estimate" without Helius. The key stays on the server.
- **Solana.** One market per venue per day only works if opening it costs a fraction of a cent: a 5 USDC hedge cannot carry a 3 USDC fee.
- **Open-Meteo** (keyless): Geocoding, Ensemble and Forecast/Archive APIs, called from the browser and the server.

## Bounties

| Bounty | Prize | Slots | Required tech | Code file | DEMO step |
| --- | --- | --- | --- | --- | --- |
| 1st Place | $9,900 | 6 placements | Solana | whole repo | 1 to 8 |
| Best use of the pm-AMM by PREDICT Spark | $1,000 | 1 | pm-AMM, $PREDICT | `lib/adapter-real.ts` | 5 |
| Free Helius RPC for All Hackathon Participants | 1 month of Helius Developer plan | open | Helius | `lib/helius.ts` | 5 |

The main track `1st Place` is automatic: every submission is scored. The two others are opt-in; entry steps are in `DELIVERY.md`.

pm-AMM qualification, quoted: the pm-AMM "must be a core part of the product, not a side feature or a mock". Traction is the heaviest criterion. Measured traction, written only by `npm run proof`:

<!-- PROOF:BEGIN traction -->
Not run in this build: no on-chain traction counter exists yet (markets opened by the demo signer are not indexed, and live pm-AMM account decoding is not built).
<!-- PROOF:END traction -->

## Deployed addresses

| What | Where |
| --- | --- |
| Live app | https://hyetra.vercel.app |
| pm-AMM program (by PREDICT, used by Hyetra) | `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` on Solana devnet |

Registry not deployed in this build: the Anchor program in `contracts/` has never been deployed, so there is no registry id or explorer link.

## Quickstart

```bash
npm install
cp .env.example .env.local   # optional: every variable has a working fallback
npm run dev                  # http://localhost:3000
npm test                     # core math, seed price, schema and error tests, no network
npm run proof                # live checks; rewrites the PROOF blocks; always exits 0
```

`npm run demo:reset` puts the seed state back before a live demo. On chain it is a no-op by design: every open creates a fresh market address and the settled demo market is fixture data.

| Variable | What it does |
| --- | --- |
| `HELIUS_RPC_URL` | Server-only Helius devnet RPC. Without it, the public devnet endpoint is used and no priority fee is estimated. |
| `HELIUS_PRIORITY_FEE_LEVEL` | Optional, server-only. Helius priority level for the step 5 buy (`Medium` by default). |
| `DEMO_SIGNER_SECRET_KEY` | Server-only devnet keypair (JSON byte array) that signs market opens and buys. Without it the app shows sample data. |
| `ADAPTER_MODE` | `real` turns on the pm-AMM adapter when the demo signer is set; anything else keeps the fake adapter. |
| `NEXT_PUBLIC_PMAMM_PROGRAM_ID` | pm-AMM program id. Empty uses the kit id above. |
| `NEXT_PUBLIC_PROGRAM_ID` | Hyetra settlement registry, once deployed from `contracts/`. |
| `FAUCET_URL`, `EXPLORER_CLUSTER` | Optional. pm-AMM mUSDC faucet and explorer cluster; both default to devnet values. |
| `NEXT_PUBLIC_BRAND_FILES` | Filled by `next.config.ts` at build time. Leave empty. |

## Proof

Written by `npm run proof` from real calls. Each block says when it ran, or why it did not.

**Ensemble** (Open-Meteo, Göreme, three days out, 5 mm line)

<!-- PROOF:BEGIN ensemble -->
Run 2026-12-02T10:37:19Z. Open-Meteo Ensemble (ecmwf_ifs025) for Göreme, Nevşehir, Türkiye (38.643, 34.829) on 2026-12-05: 51 members, 0 above 5 mm, share 0%, seed price 2.0%. Latency 286 ms.
<!-- PROOF:END ensemble -->

**Devnet** (slot and pm-AMM program check)

<!-- PROOF:BEGIN devnet -->
Run 2026-12-02T10:37:19Z. Through public devnet: slot 528636836. pm-AMM program GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y is executable. Latency 225 ms.
<!-- PROOF:END devnet -->

**Market** (one real pm-AMM open and a 5 USDC YES buy, signed by the devnet demo signer)

<!-- PROOF:BEGIN market -->
Not run in this build: DEMO_SIGNER_SECRET_KEY is not configured.
<!-- PROOF:END market -->

## Tech stack

Next.js 15 (App Router), React 19, TypeScript 5 (strict), Tailwind CSS 4, shadcn-style primitives, three 0.187 with React Three Fiber 9 and drei 10 (the rain gauge), `@solana/web3.js` 1.98, `@solana/spl-token` 0.4, `@solana/wallet-adapter-react` 0.15 and `@solana/wallet-adapter-base` 0.9, `@pm-amm/sdk` and `@anchor-lang/core` (server only), zod 4, tsx 4 for tests, Vercel. The settlement registry in `contracts/` is an Anchor program.

## Built during the hackathon

Everything in this repository was built during the Perps and Prediction Markets hackathon (Solana Foundation): the forecast pricing, the pm-AMM open and buy path, the Helius priority fee, the market board, the 3D rain gauge and the registry program.

## Open source used

- pm-AMM SDK (`@pm-amm/sdk`) by PREDICT, with Anchor (`@anchor-lang/core`) on the server
- Open-Meteo APIs (Geocoding, Ensemble, Forecast and Archive)
- Anchor, for the registry program in `contracts/`
- three.js, React Three Fiber and drei
- Next.js, React, Tailwind CSS, Radix Slot, class-variance-authority, clsx, tailwind-merge, lucide-react
- `@solana/web3.js`, `@solana/spl-token`, `@solana/wallet-adapter-react`, `@solana/wallet-adapter-base`
- zod, tsx

## Security

Wallets connect only and are never asked to sign; devnet transactions are signed by a server-held demo signer. Details in `SECURITY.md` and on `/about#security`.

## AI use

We used AI coding assistants to write and refactor code and documentation in this repository. The product idea, the choice of the pm-AMM and Open-Meteo, and the review of what ships are the builder's own.
