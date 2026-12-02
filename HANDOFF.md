# HANDOFF: Hyetra

You are picking up a running Next.js 15 scaffold. Read this file, then `IDENTITY.md`, then start on the Mission list in order. Keep `npm run build` green after every change.

## 1. Context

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

## 2. Current state

Identity: see IDENTITY.md (direction D2, structure S3, archetype L7, kit K6)

Gallery direction: white poster ground, chartreuse `#a3c918` as flat blocks, Unbounded for display and Manrope for body, sharp corners, borderless cards.

### Routes (Structure S3 guided flow)

| Route | File | Reached from |
| --- | --- | --- |
| `/` | `app/page.tsx` | Header brand link |
| `/hedge/venue`, `/hedge/date`, `/hedge/threshold`, `/hedge/cover` | `app/hedge/[step]/page.tsx` (+ `components/hedge-flow.tsx`) | Header "Price a hedge", hero CTA, step cards, progress bar |
| `/result/[id]` (seed ids and `draft`) | `app/result/[id]/page.tsx` | Header "Last settlement", market list rows, end of the cover step |
| `/about` | `app/about/page.tsx` | Header "Method", footer |

The flow state lives in the URL query (`venue, lat, lon, date, mm, loss`), so browser back and forward keep the input. `HedgeFlow` is keyed by the query string so each history entry restores exactly what it holds. A progress nav shows all four steps. Each step asks one question and shows a live "Your hedge so far" preview.

### File map

- `lib/data.ts`: `RainMarket` type plus 10 seed markets (8 open, 2 settled: Izmir 18.2 mm YES and London 1.4 mm NO).
- `lib/flow.ts`: step list, URL state parse and serialize, `DEFAULT_L0 = 160`.
- `lib/weather.ts`: **real** Open-Meteo calls: `searchPlaces`, `fetchEnsembleDay` (51 member ECMWF IFS 0.25, hourly precipitation summed per local day), `fetchObservedPrecip` (archive or forecast API), `gridCellKm`.
- `lib/pmamm.ts`: **real** pm-AMM math (Gaussian invariant, `poolAtPrice`, `quoteBuyYes`, `costToCover`, `effectiveLiquidity` = L0·sqrt(days)). **Mocked adapters:** `openForecastSeededMarket`, `buyYes`, `claimWinnings` (each marked `TODO: swap mock for ...`).
- `lib/solana.ts`: **real** web3.js reads through Helius when `NEXT_PUBLIC_HELIUS_RPC_URL` is set, public devnet otherwise: `getChainPulse` (slot, pm-AMM program and registry program checks) and `readMarketAccount` (raw account; IDL decoding is a TODO).
- `components/rain-gauge-stage.tsx` + `components/rain-gauge-canvas.tsx`: the K6 3D object.
- `components/hedge-flow.tsx`: progress nav, the four step inputs, ensemble member bars, quote panel.
- `components/result-actions.tsx`: `ShareResult` (native share or clipboard) and `ClaimPanel`.
- `components/site-header.tsx`: sticky solid header with a LINE border.
- `components/ui/*`: button, card, badge and input restyled for D2 (rounded-none, flat fills, no shadows, no card borders).
- `contracts/`: Anchor settlement registry (`register_market`, `record_observation`). The crate is still named `app` for the deploy tooling.
- Brand: `public/logo.svg` (rain drop filled to a threshold line), `app/icon.svg`, `app/opengraph-image.tsx`, `public/illustrations/scene-1..3.svg`.

**Not installed:** `@pm-amm/sdk`. Its npm name, version and exports could not be verified while scaffolding, so it is not in `package.json`. Adding an unresolvable package would break `npm install`. Verify it first (Mission step 0).

### Kit K6 signature interactions

1. **Shipped:** on `/`, one orbitable rain gauge built from primitives (tube, funnel, base, 51 member markers). The water level is the selected seed market's `membersAbove / members`. Markers above the threshold are raised and inked. The venue buttons switch the market and the gauge refills. It loads through `next/dynamic` with `ssr: false`, inside an error boundary that falls back to scene-1. It uses `frameloop="demand"`, the colors come from CSS variables, and under reduced motion the level jumps instead of easing.
2. **To do (frontend phase):** the object reacts to live flow input. Show the gauge in the `/hedge/*` preview, driven by the fetched ensemble totals and the threshold the user types.
3. **To do (frontend phase):** a step-linked camera move: venue step looks down on the ring (the grid cell), the threshold step looks at the tube's tick line.

### One mark proof (`components/site-header.tsx`)

```tsx
<Link href="/" className="flex items-center gap-3 font-display text-lg tracking-tight">
  <BrandMark size={30} />
  Hyetra
</Link>
```

Scene slots placed: `n={1}` (gauge fallback, home), `n={2}` (problem section), `n={3}` (settlement section).

## 3. Mission (in order)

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

The 90 second demo: wedding garden problem (0 to 15 s), venue, date and 5 mm leading to 19 of 51 and 37%, then the market opens (15 to 35 s), 400 USDC of cover and the sqrt(T minus t) line (35 to 55 s), market list gap badges (55 to 65 s), the 18 mm settlement proof (65 to 80 s), the claim landing in the wallet (80 to 90 s).

## 4. Constraints

- Next.js 15 App Router, TypeScript strict, Tailwind v4 (no config file), deploys to Vercel: no custom server, no runtime file writes, and no resolver key on Vercel.
- `IDENTITY.md` is law for every color, font, route, layout and animation. Colors only through `app/globals.css` tokens. Keep radius sharp and cards borderless. Every keyframe starts with `hyetra-`. Never edit `IDENTITY.md` above its Amendments heading.
- Use the `components/ui` primitives with `cn()`, never bare controls.
- Copy: English, human tone, concrete numbers, no em dashes, none of: seamless, leverage, empower, revolutionize, streamline, game-changer, cutting-edge, delve, robust, unlock, elevate, harness, effortless.
- Do not label simulated actions as real. The UI already says when an adapter is mocked. Keep that honest until the swap is done.
- When the deadline gets close, cut scope rather than polish. Steps 1, 2, 3 and 5 are the demo. Step 4's live decoding can fall back to seed prices.
- Run `npm run build` after every change.

## 5. Definition of done

- Deployed on Vercel at https://hyetra.vercel.app, and the README demo link works.
- The 90 second flow runs end to end on devnet: open, buy, resolve, claim, with real signatures.
- The wow moment has been rehearsed with at least three different cities, each under 10 seconds.
- README traction numbers are filled in, and the pm-AMM and Helius bounty opt-ins are submitted before 8 December 16:00 ET.
