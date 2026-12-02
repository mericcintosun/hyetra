# DEMO: Hyetra in 90 seconds

**Problem.** An outdoor event organizer loses money if it rains, and nobody insures a village garden on one date. A 140 guest wedding on a Göreme vineyard terrace pays about 400 USDC for a tent and lost deposits if more than 5 mm falls.

**Trigger.** The visitor opens `/`.

**Wow moment.** A judge types their own city and a date. The 51 ECMWF ensemble runs are counted live from Open-Meteo, and that share becomes the opening price of a market.

**Closing line.** "Every venue, every date, a hedge priced by the forecast."

**Demo start route: `/`**

## Steps

| # | Route | File | What the judge sees | Real or simulated today |
| --- | --- | --- | --- | --- |
| 1 | `/` | `app/page.tsx` | The problem in one line and the orbitable rain gauge, filled to the seed market's `membersAbove / members` (Göreme: 19 of 51). | Real render on seed data. |
| 2 | `/hedge/venue` | `app/hedge/[step]/page.tsx` | Search a place. Open-Meteo geocoding pins the grid cell that prices and settles the market. | Real (Open-Meteo geocoding). |
| 3 | `/hedge/date` | `app/hedge/[step]/page.tsx` | Pick the day. The 51 ensemble runs are fetched and counted live. | Real (Open-Meteo Ensemble API). |
| 4 | `/hedge/threshold` | `app/hedge/[step]/page.tsx` | Set the line in mm. The share of runs above it is the probability, for example 19 of 51 runs over 5 mm opens at 37%. | Real count, real math. |
| 5 | `/hedge/cover` | `app/hedge/[step]/page.tsx` | Enter the loss (400 USDC). The pm-AMM quote shows cost, average fill and price impact. One click opens the market and buys YES, through `POST /api/markets/open` and `POST /api/markets/[id]/buy`, then lands on `/result/draft`. | Quote is real math. Real on devnet when `ADAPTER_MODE=real`: the server recounts the ensemble, opens a pm-AMM market at that share through `@pm-amm/sdk` and buys YES, signed by the devnet demo signer; the result shows the market address, both signatures and explorer links. Without a funded signer it runs on the fake adapter and the UI says "Sample data". |
| 6 | `/result/[id]` (seed id `alsancak-harbour-fair`) | `app/result/[id]/page.tsx` | The settled Izmir market: 18.2 mm observed against a 5 mm line, with the Open-Meteo URL and raw JSON. This is the proof step: the Anchor registry in `contracts/` records it with `register_market` at open and `record_observation` at settlement. | Observation is read live from Open-Meteo, with the seed value as fallback. **Resolution reads seed data**; the registry calls are not sent yet. |
| 7 | `/result/[id]` then `/about` | `app/result/[id]/page.tsx`, `app/about/page.tsx` | Claim 400 USDC on the same page through `POST /api/markets/[id]/claim`; the balance goes up. Then `/about` explains the method and reads devnet live. | **Claim is simulated** (fake adapter). The devnet slot read on `/about` is real. |

## Real and fake after Phase 2

- `getAdapter()` (`lib/adapter-select.ts`, re-exported from `lib/adapter.ts`) returns `fakeAdapter` unless `ADAPTER_MODE=real` and `DEMO_SIGNER_SECRET_KEY` is set.
- Real with the demo signer: open and buy (step 5) on Solana devnet.
- Still fake in every mode: resolve (step 6, seed `status` and `observedMm`), claim (step 7).
- Always real: geocoding, ensemble counting, observed rainfall read, pm-AMM quote math, Solana devnet reads.
