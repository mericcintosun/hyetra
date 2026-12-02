# DEMO: Hyetra in 90 seconds

**Problem.** An outdoor event organizer loses money if it rains, and nobody insures a village garden on one date. A 140 guest wedding on a Göreme vineyard terrace pays about 400 USDC for a tent and lost deposits if more than 5 mm falls.

**Trigger.** The visitor opens `/`.

**Wow moment.** A judge types their own city and a date. The 51 ECMWF ensemble runs are counted live from Open-Meteo, and that share becomes the opening price of a market.

**Closing line.** "Every venue, every date, a hedge priced by the forecast."

**Demo start route: `/`**

**Before a live demo:** `npm run demo:reset` (seed state back to the fixtures; nothing on chain needs resetting, see README).

## Steps

| # | Route | File | What the judge sees | Real or simulated today |
| --- | --- | --- | --- | --- |
| 1 | `/` | `app/page.tsx` | The problem in one line and the orbitable rain gauge, filled to the seed market's `membersAbove / members` (Göreme: 19 of 51). | Real render on seed data. |
| 2 | `/hedge/venue` | `app/hedge/[step]/page.tsx` | Search a place. Open-Meteo geocoding pins the grid cell that prices and settles the market. | Real (Open-Meteo geocoding). Zero results show "Try Göreme". |
| 3 | `/hedge/date` | `app/hedge/[step]/page.tsx` | Pick the day. The 51 ensemble runs are fetched and counted live. | Real (Open-Meteo Ensemble API), cached by cell and date for 10 minutes. |
| 4 | `/hedge/threshold` | `app/hedge/[step]/page.tsx` | Set the line in mm. The share of runs above it is the probability, for example 19 of 51 runs over 5 mm opens at 37%. | Real count, real math, reusing the date step's fetch. |
| 5 | `/hedge/cover` | `app/hedge/[step]/page.tsx` | Enter the loss (400 USDC). The pm-AMM quote shows cost, average fill and price impact. One click opens the market and buys YES, through `POST /api/markets/open` and `POST /api/markets/[id]/buy`, then lands on `/result/draft`. The wallet panel under the button walks through pending, confirmed, rejected or failed. | Real on devnet when `ADAPTER_MODE=real` and the demo signer is set: the server recounts the ensemble, opens a pm-AMM market at that share and buys YES, signed by the devnet demo signer. Both calls carry an idempotency key, so a double click or a retry opens one market. Before the buy, `lib/helius.ts` asks Helius `getPriorityFeeEstimate` and the buy carries that compute unit price; `/result/draft` says "Priority fee 4,200 microlamports (Helius)" with the real number, or "Public devnet RPC, no priority fee estimate" without `HELIUS_RPC_URL`. Above the button a plain line says what the buy does and that the wallet is not asked to sign. Without a funded signer it runs on the fake adapter and the UI says "Sample data". |
| 6 | `/result/[id]` (seed id `alsancak-harbour-fair`) | `app/result/[id]/page.tsx` | The settled Izmir market: 18.2 mm observed against a 5 mm line, with the Open-Meteo URL and raw JSON. | Observation read live from Open-Meteo, seed value as fallback. **Resolution stays seed-backed** (`status`, `observedMm` from `lib/data/seed.json`); the resolver script is later. |
| 7 | `/result/[id]` then `/about` | `app/result/[id]/page.tsx`, `app/about/page.tsx` | Claim 400 USDC on the same page through `POST /api/markets/[id]/claim`. In real mode the starting number is the demo signer's live mUSDC balance. Then `/about` explains the method and reads devnet live. | **Real** when the id is a market address resolved on chain and the SDK exposes `claimWinnings` (balance read before and after). **Simulated and labelled** for seed ids (the demo's `alsancak-harbour-fair`), unresolved markets or a failed call. The devnet slot read on `/about` is real. |
| 8 | `/hedge/board` | `app/hedge/[step]/page.tsx`, `components/market-board.tsx` | The model against market board, one click from the header ("Market board"), the home page and every result page. One card per open market: place, date, line in mm, market price, the share of the 51 ensemble runs above the line counted again just now, and "Model says wetter" or "Model says drier" where the two differ by 10 points or more. "Cover this venue" starts the cover step for that market. | The ensemble recount is **real** (Open-Meteo through `fetchForecastSeed`, cached 10 minutes per cell and date); a card whose recount fails shows the seed value labelled "Seed forecast". The market price is **seed data** for seed markets and the devnet opening price for markets this server opened in real mode (no live pm-AMM account decoding yet). |

## Real and fake after Phase 3

`getAdapter()` (`lib/adapter-select.ts`, re-exported from `lib/adapter.ts`) returns `fakeAdapter` unless `ADAPTER_MODE=real` and `DEMO_SIGNER_SECRET_KEY` is set. Per step, the real path and the fallback branch live in the same file:

- Step 1: real `app/page.tsx` (`getAdapter().listMarkets()`); fallback in the same file: `EmptyState` when no market is open, `app/error.tsx` on a failed read.
- Step 2: real `components/hedge-flow.tsx` (`searchPlaces` in `lib/weather.ts`); fallback in the same file: `EmptyState` "Try Göreme" from the seed shortcuts, `ErrorState` that re-runs the search.
- Step 3: real `components/hedge-flow.tsx` (`useEnsemble`, `fetchEnsembleDay`); fallback in the same file: `EmptyState` back to the venue plus one retry, `ErrorState` that re-runs the fetch.
- Step 4: real `components/hedge-flow.tsx` (`membersAbove`, `seedPrice`); fallback in the same file: the same empty and error branches as step 3, since it reads the cached ensemble.
- Step 5: real `lib/adapter-real.ts` (`realAdapter.openMarket`, `realAdapter.buy`, custom seed first); fallback in the same file: the swap-pulled standard market (`open_fallback`), and `lib/adapter-select.ts` picks `fakeAdapter` without a signer.
- Step 6: real `app/result/[id]/page.tsx` (`fetchObservedPrecip`); fallback in the same file: the seed `observedMm` when the live read fails. Outcome is seed data.
- Step 7: real `lib/adapter-real.ts` (`realAdapter.claim`, `claim_real`); fallback in the same function: `claim_fallback` delegating to `fakeAdapter.claim` with the reason in the note. Balance: real `lib/solana.ts` `readUsdcBalance`, fallback 112.40 "Example organizer balance" in `app/result/[id]/page.tsx`.

- Step 8: real `app/hedge/[step]/page.tsx` (`BoardData`: `getAdapter().listMarkets()` plus `fetchForecastSeed` per open market, `boardRow` in `lib/data.ts`); fallback in the same file: a failed recount keeps the seed `modelNow` ("Seed forecast"), a failed list renders `ErrorState` with "Load the board again", no open markets renders `EmptyState` with a link to `/hedge/venue` (`components/market-board.tsx`).

Always real: geocoding, ensemble counting, observed rainfall read, pm-AMM quote math, Solana devnet reads, the board recount.
Real when `HELIUS_RPC_URL` is set: the Helius priority fee estimate on the step 5 buy.
Still seed data in every mode: resolution (step 6), seed market prices on the board (step 8).
