# HANDOFF: Hyetra

You are picking up a running Next.js 15 app. Read `IDENTITY.md`, then this file, then `CLAUDE.md` and `DEMO.md`. Keep `npm run build` green after every change.

## Goal

Phase 1 (walking skeleton, seams and the demo contract): make the whole 90 second demo path clickable on seed data behind seams that Phase 2 swaps for real behavior without touching page files. Seams: `DEMO.md`, the adapter (`lib/adapter.ts`), the API route stubs (`app/api/markets/*`), the seed script (`scripts/seed.mjs`), and the tokens and shell audit.

## Status

Phase 1 written. All five slices are in place. Nothing was run by the agent (no shell); the build result is whatever the runner reports.

- Slice 1, typed core and seed: done. `RainMarket` and `MarketStatus` are declared only in `lib/types.ts` (with `OpenMarketInput`, `AdapterResult`, `OpenMarketResult`, `VenueShortcut`, `ApiResponse<T>`). Seed records moved to `lib/data/seed.json` (same 10 ids). `lib/data.ts` is a thin helper over `lib/data/seed.ts`.
- Slice 2, adapter seam and API stubs: done. Server pages call `getAdapter()`. Client components get data as props and call actions through `fetch` (`postJson` in `lib/api.ts`).
- Slice 3, shell: done. Title template, active nav with `aria-current="page"`, four `loading.tsx` files, empty states, error page with retry and a home link.
- Slice 4, tokens and responsive: done. The hex audit was already clean; IDENTITY-named tokens and scale tokens were added to `@theme`. Wide elements wrapped in `overflow-x-auto`.
- Slice 5, docs: done.

## Decisions

- **JSON seed.** Seed markets live in `lib/data/seed.json` so the plain Node script `scripts/seed.mjs` reads exactly the data the app renders, without a TS toolchain. `lib/data/seed.ts` types it (status is narrowed to `MarketStatus`, unknown values fall back to `open`).
- **Adapter seam.** `lib/adapter.ts` defines `MarketAdapter` (`listMarkets`, `getMarket`, `openMarket`, `buy`, `claim`) plus a `mode`. `fakeAdapter` reads seed data and delegates to the three mocks in `lib/pmamm.ts`. `realAdapter` throws `real adapter lands in Phase 2`. `getAdapter()` returns real only when `ADAPTER_MODE=real`. Resolution has no verb yet: settled state is read from seed (`status`, `observedMm`), which matches DEMO.md step 6.
- **Props from server.** `app/layout.tsx` passes `lastSettledId` to `SiteHeader`; `app/page.tsx` passes open markets to `RainGaugeStage`; `app/hedge/[step]/page.tsx` passes `venueShortcuts` (via `shortcutsFrom`) to `HedgeFlow`. No client component imports `lib/data.ts`. Server pages still import the pure helpers `GAP_ALERT`, `modelGap` and `shortcutsFrom` from `lib/data.ts`; those are not data reads.
- **Header split.** `components/site-header.tsx` stays a server component holding the one `BrandMark`; the nav moved to the client child `components/header-nav.tsx` for `usePathname`.
- **API ids.** `/api/markets/draft/buy` and `/api/markets/draft/claim` map the id `draft` to `null` (a market with no address yet). The claim panel posts the seed market id.
- **API error status.** Success is 200. Unknown id on `GET /api/markets/[id]` returns a 404 envelope. Any thrown adapter error (for example the real adapter placeholder) returns a 500 `adapter_error` envelope. Validation and timeouts are Phase 2.

## Failed attempts

None.

## Files changed

New:
- `lib/types.ts`, `lib/data/seed.json`, `lib/data/seed.ts`, `lib/adapter.ts`, `lib/api.ts`
- `scripts/seed.mjs`
- `app/api/markets/route.ts`, `app/api/markets/[id]/route.ts`, `app/api/markets/open/route.ts`, `app/api/markets/[id]/buy/route.ts`, `app/api/markets/[id]/claim/route.ts`
- `app/loading.tsx`, `app/hedge/[step]/loading.tsx`, `app/result/[id]/loading.tsx`, `app/about/loading.tsx`
- `components/header-nav.tsx`, `components/loading-blocks.tsx`
- `DEMO.md`, `CLAUDE.md`

Edited:
- `lib/data.ts`, `lib/pmamm.ts` (types moved out and re-exported; math untouched), `package.json` (seed script)
- `app/layout.tsx`, `app/page.tsx`, `app/hedge/[step]/page.tsx`, `app/result/[id]/page.tsx`, `app/about/page.tsx`, `app/error.tsx`, `app/globals.css`
- `components/site-header.tsx`, `components/rain-gauge-stage.tsx`, `components/hedge-flow.tsx`, `components/result-actions.tsx`
- `.env.example`, `README.md`, `HANDOFF.md`

## Commands run

None, agent has no shell; runner ran build.

## Open questions

- **Unverified by the agent:** `npm run build`, `npm run seed` (and its twice-identical output), `anchor build`, the 375px walk. All need a shell.
- **Banned word Grep:** the only hits for the banned vocabulary are the banned-word list itself in `CLAUDE.md` line 41 (required by the spec). No prose uses them.
- **Nav item "Open markets"** (`components/header-nav.tsx`) links `/#markets`, which is an anchor on `/`, not a DEMO.md route. Kept because it was there before; it never shows as active.
- **`modelGap`, `GAP_ALERT`, `shortcutsFrom`** are still imported from `@/lib/data` by three server pages (`app/page.tsx` line 8, `app/hedge/[step]/page.tsx` line 5, `app/result/[id]/page.tsx` line 9). They are pure helpers, not seed reads. Move them to a `lib/market-math.ts` in Phase 2 if the seed module should become adapter-only.
- **Claim balance:** the claim panel starts at a fixed 112.40 USDC (`app/result/[id]/page.tsx`, `startBalance={112.4}`). Phase 2 reads the real USDC ATA before and after.
- **New tokens in `@theme`** (`ground`, `ink`, `line`, `on-accent`, `chartreuse`, `gutter`, `section`, `poster`, `display`, `sharp`) are defined but not yet used by components; Phase 5 can adopt them.
- No new dependency, page route or env variable beyond `ADAPTER_MODE` and `NEXT_PUBLIC_BRAND_FILES` was added.

## Next best step

Phase 2: verify `@pm-amm/sdk` (name, version, exports, program id) before adding it; fill `realAdapter` in `lib/adapter.ts`; add the wallet adapter (Phantom, Solflare) with a single `@solana/web3.js` copy; route reads and sends through Helius; add `npm run proof` for the resolver and registry `record_observation`. Pages should not need edits.

---

## Context (kept from the scaffold handoff)

**Product:** Hyetra. Rain hedges for outdoor events: an organizer buys cover for one venue's coordinates on one date. The forecast sets the price, and the observed rainfall settles it automatically.

**Plain pitch:** You are holding an outdoor wedding, concert or market. If it rains that day, the tent rental and the cancellation costs come out of your pocket. You open Hyetra and enter the venue, the date and a threshold like "more than 5 mm of rain". Hyetra shows the rain probability according to the weather models and what it costs to cover your loss. You pay and get the cover. If it does rain, the money reaches you the next day. If it stays dry, all you lost is the small premium.

**Hackathon:** Perps and Prediction Markets (Solana Foundation), online, solo entries allowed.
**Submission deadline:** Tuesday 8 December 2026, 16:00 ET (21:00 UTC). Submissions can be edited until then.
**Target track:** Main track, 1st Place ($9,900; six placements share $50,000). Also opt in to **Best use of the pm-AMM by PREDICT Spark** (a $1,000 investment, not a grant) and **Free Helius RPC** (one month of the Developer plan).

**Judging (verbatim):** "could this be a real product that people will actually use?" Judges look for "a real user and problem, a working end-to-end demo, a reason it belongs on Solana, and quality of execution." If you extend an existing project, only the hackathon work is scored.

**Verified submission requirements:**
- Register and submit with "Submit Project" before the deadline.
- At least one link: GitHub repo, live demo or video.
- The product must be a working end-to-end demo.
- List any open source components used (README already does).
- One submission per team; teammates are invited from the form.
- pm-AMM bounty: public repo plus a short demo, and the pm-AMM must be a core part of the product, "not a side feature or a mock". On-chain traction (users, trades, volume, fees) is the heaviest criterion. If no entry meets the bar, no winner is picked.
- Helius credit: submit to the Helius bounty and put the Helius account email in "How can judges reach you?". The builder decides which email to use there. Do not fill it in yourself.
- Check on the form whether bounty opt-in is a checkbox or a separate step. That has not been verified.

### Routes (Structure S3 guided flow)

| Route | File | Reached from |
| --- | --- | --- |
| `/` | `app/page.tsx` | Header brand link |
| `/hedge/venue`, `/hedge/date`, `/hedge/threshold`, `/hedge/cover` | `app/hedge/[step]/page.tsx` (+ `components/hedge-flow.tsx`) | Header "Price a hedge", hero CTA, step cards, progress bar |
| `/result/[id]` (seed ids and `draft`) | `app/result/[id]/page.tsx` | Header "Last settlement", market list rows, end of the cover step |
| `/about` | `app/about/page.tsx` | Header "Method", footer |
| `/api/markets`, `/api/markets/[id]`, `/api/markets/open`, `/api/markets/[id]/buy`, `/api/markets/[id]/claim` | `app/api/markets/**/route.ts` | `HedgeFlow` (open, buy), `ClaimPanel` (claim) |

The flow state lives in the URL query (`venue, lat, lon, date, mm, loss`), so browser back and forward keep the input. `HedgeFlow` is keyed by the query string so each history entry restores exactly what it holds.

### File map

- `lib/types.ts`: the only declaration of `RainMarket`, `MarketStatus`, `OpenMarketInput`, `AdapterResult`, `OpenMarketResult`, `VenueShortcut`, `ApiResponse<T>`.
- `lib/data/seed.json`: 10 seed markets (8 open, 2 settled: Izmir 18.2 mm YES and London 1.4 mm NO). `lib/data/seed.ts` types it as `seedMarkets`.
- `lib/data.ts`: helpers over the seed (`markets`, `getMarket`, `openMarkets`, `settledMarkets`, `GAP_ALERT`, `modelGap`, `venueShortcuts`, `shortcutsFrom`).
- `lib/adapter.ts`: `MarketAdapter`, `fakeAdapter`, `realAdapter` (throws until Phase 2), `getAdapter()` (reads `ADAPTER_MODE`).
- `lib/api.ts`: `ok`, `fail` envelope builders and the client `postJson`.
- `app/api/markets/*`: route handlers returning `ApiResponse` from `getAdapter()`.
- `scripts/seed.mjs`: validates the seed and writes `fixtures/seed-state.json` deterministically.
- `lib/flow.ts`: step list, URL state parse and serialize, `DEFAULT_L0 = 160`.
- `lib/weather.ts`: **real** Open-Meteo calls: `searchPlaces`, `fetchEnsembleDay` (51 member ECMWF IFS 0.25, hourly precipitation summed per local day), `fetchObservedPrecip`, `gridCellKm`.
- `lib/pmamm.ts`: **real** pm-AMM math (Gaussian invariant, `poolAtPrice`, `quoteBuyYes`, `costToCover`, `effectiveLiquidity` = L0·sqrt(days)). **Mocked actions:** `openForecastSeededMarket`, `buyYes`, `claimWinnings`, now called only by `fakeAdapter`.
- `lib/solana.ts`: **real** web3.js reads through Helius when `NEXT_PUBLIC_HELIUS_RPC_URL` is set, public devnet otherwise.
- `components/rain-gauge-stage.tsx` + `components/rain-gauge-canvas.tsx`: the K6 3D object (markets come in as props).
- `components/hedge-flow.tsx`: progress nav, the four step inputs, ensemble member bars, quote panel; open and buy via `fetch`.
- `components/result-actions.tsx`: `ShareResult` and `ClaimPanel` (claim via `fetch`).
- `components/site-header.tsx` + `components/header-nav.tsx`: sticky solid header with a LINE border; active nav item.
- `components/loading-blocks.tsx`: flat SURFACE blocks for the `loading.tsx` files.
- `components/ui/*`: button, card, badge and input restyled for D2.
- `contracts/`: Anchor settlement registry (`register_market`, `record_observation`).
- Brand: `public/logo.svg`, `app/icon.svg`, `app/opengraph-image.tsx`, `public/illustrations/scene-1..3.svg`.

**Not installed:** `@pm-amm/sdk`. Verify it first (Mission step 0).

### Kit K6 signature interactions

1. **Shipped:** on `/`, one orbitable rain gauge built from primitives. The water level is the selected seed market's `membersAbove / members`. Loads through `next/dynamic` with `ssr: false`, inside an error boundary that falls back to scene-1.
2. **To do (frontend phase):** the gauge in the `/hedge/*` preview, driven by the fetched ensemble totals and the typed threshold.
3. **To do (frontend phase):** a step-linked camera move between the ring view and the tick line view.

### One mark proof (`components/site-header.tsx`)

```tsx
<Link href="/" className="flex shrink-0 items-center gap-3 font-display text-lg tracking-tight">
  <BrandMark size={30} />
  Hyetra
</Link>
```

## Mission (in order)

0. **Hour 0 to 1: pm-AMM kit check.** Run the Node quickstart from https://predict-pm-amm.dev (read `llms.txt` and `hackathon.md`) against Helius devnet. Get mUSDC from the faucet. Confirm the SDK package name, the custom seed market parameters and the program id, then add the SDK to `package.json` with the verified range. Put the program id in `NEXT_PUBLIC_PMAMM_PROGRAM_ID`. Sign up for the Helius bounty now so the credit covers the build.
1. **Forecast seeded market opening (3.5 h).** Add `@solana/wallet-adapter-react` (Phantom, Solflare). Replace `openForecastSeededMarket` with the SDK custom seed create call, priced at `seedPrice()`. Done when: entering "Göreme, 13 Dec, 5 mm" counts the runs (for example 19 of 51), you click once, a devnet market exists at that price, and the result page shows its address with an explorer link. If custom seed fights you (error 6007), open a standard market and pull the price to the forecast with the first swap.
2. **Hedge calculator and trade (3 h).** Swap `quoteBuyYes` and `costToCover` for SDK math if it matches ours, and keep the UI. Replace `buyYes` with the kit's swap helper, creating the YES and NO token accounts first (errors 6007 and 3012). Done when: a 400 USDC loss shows the cost, average fill and price impact, the swap confirms, and the result page shows the signature.
3. **Resolver and proof page (2 h).** Write `scripts/resolve.ts`, run locally or from GitHub Actions with the authority key as a secret, never on Vercel. It calls `fetchObservedPrecip`, then pm-AMM `resolveMarket`, then the registry `record_observation` with the SHA-256 of the raw JSON. Open two past-dated demo markets and resolve them. Done when: `/result/<id>` shows the live Open-Meteo value, the URL, the raw JSON and the resolve tx.
4. **Market list with live price against forecast (2 h).** Replace the seed `marketPrice` with decoded pm-AMM accounts read through Helius (`readMarketAccount` plus the IDL), and refresh `modelNow` from the ensemble. Done when: 6 or more markets are listed, with "Model says wetter or drier" badges on real gaps.
5. **Claim and balance (1.5 h).** Replace `claimWinnings`, then read the USDC ATA balance before and after. Done when: the organizer's balance goes up live on `/result/<settled id>`.
6. **Kit signatures 2 and 3** (see above), about 1.5 h.
7. **Wow moment rehearsal (1 h).** A judge types their own city and this weekend. The runs are counted and the market opens on chain in under 10 seconds. Cache ensemble responses per cell and date, and pre-warm token accounts.
8. **Traction (1 h).** Get hackathon participants to open markets for their own cities' weekends on devnet. Open 2 or 3 small mainnet markets. Report the counts in the README, since they are the heaviest pm-AMM bounty criterion.
9. **Contract.** `cd contracts && anchor keys sync && anchor build && anchor deploy --provider.cluster devnet`, then set `NEXT_PUBLIC_PROGRAM_ID`. `/about` confirms it is live.
10. **Submission.** Finish the README (traction numbers, a "built during the hackathon" line). The builder records the 90 second video. Opt in to the pm-AMM and Helius bounties.

The 90 second demo: wedding garden problem (0 to 15 s), venue, date and 5 mm leading to 19 of 51 and 37%, then the market opens (15 to 35 s), 400 USDC of cover and the sqrt(T minus t) line (35 to 55 s), market list gap badges (55 to 65 s), the 18 mm settlement proof (65 to 80 s), the claim landing in the wallet (80 to 90 s). Step by step routes: `DEMO.md`.

## Constraints

- Next.js 15 App Router, TypeScript strict, Tailwind v4 (no config file), deploys to Vercel: no custom server, no runtime file writes, and no resolver key on Vercel.
- `IDENTITY.md` is law for every color, font, route, layout and animation. Colors only through `app/globals.css` tokens. Keep radius sharp and cards borderless. Every keyframe starts with `hyetra-`. Never edit `IDENTITY.md` above its Amendments heading.
- Use the `components/ui` primitives with `cn()`, never bare controls.
- Copy: English, human tone, concrete numbers, no em dashes, none of the banned words listed in `CLAUDE.md`.
- Do not label simulated actions as real. Keep that honest until the swap is done.
- When the deadline gets close, cut scope rather than polish. Steps 1, 2, 3 and 5 are the demo. Step 4's live decoding can fall back to seed prices.
- Run `npm run build` after every change.

## Definition of done

- Deployed on Vercel at https://hyetra.vercel.app, and the README demo link works.
- The 90 second flow runs end to end on devnet: open, buy, resolve, claim, with real signatures.
- The wow moment has been rehearsed with at least three different cities, each under 10 seconds.
- README traction numbers are filled in, and the pm-AMM and Helius bounty opt-ins are submitted before 8 December 16:00 ET.
