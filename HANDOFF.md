REDEPLOY NEEDED: the Hyetra settlement registry (`contracts/programs/app`, crate `app`) changed bytecode in Phase 4 (authority in the PDA seeds, two events, coordinate and date checks). It was never deployed, so the next `anchor keys sync && anchor build && anchor deploy --provider.cluster devnet` is the first deploy; then set `NEXT_PUBLIC_PROGRAM_ID` and update the registry line in `SECURITY.md`.

# HANDOFF: Hyetra

## QA round 1 (live crawl of https://hyetra.vercel.app, 2026-12-02)

Note: the crawl hit the Phase 4 deploy (verified 10:13 UTC); Phase 5 was committed at 10:30 UTC. Some flagged copy (the hero "19 of 51 runs over 5 mm opens at 37%" sentence, the old footer) was already gone from source; the rest is fixed below.

- **HTTP 500 on `/hedge/venue`, `/hedge/board`, `/result/alsancak-harbour-fair`, `/result/goreme-garden-wedding`.** Every failing route renders per request in the serverless function, while `/` and `/about` are prerendered. The bare "500 Internal Server Error." page (not our `error.tsx`) means the failure happened before any boundary: the module graph of the root layout and of every page statically imported `lib/adapter-real.ts` (through `lib/adapter-select.ts`), plus `lib/solana.ts` on the hedge and result pages, which load `@solana/web3.js`, `@solana/spl-token`, `@anchor-lang/core` and `@pm-amm/sdk` as server externals. Not reproducible here (no shell), so the fix removes the whole class: `lib/adapter-select.ts` loads `lib/adapter-real.ts` with a dynamic import and only in real mode (reads fall back to the seed records with a `console.warn` if it cannot load); link helpers moved to the pure `lib/explorer.ts`; `/result/[id]` and `/about` import `lib/solana.ts` lazily inside try/catch. `MarketAdapter.signerAddress()` is now async. New `app/global-error.tsx` replaces the bare platform 500 with the calm ErrorState if the root layout ever fails. If the re-crawl still shows 500, read the Vercel function log for `/hedge/venue`; the module named there is the next suspect.
- **"Fell back to bundled data" copy.** Settlement really is sample data in this build (no resolver), so the notice stays, once per surface, in calm words: home settlement section, the result page header, `/about` trust intro. Duplicates removed from the footer, the `/about` Solana card and trust list, and the result page footer line. The result page no longer prints the raw Open-Meteo failure text; it logs a warn and says the stored total is shown.

## QA round 2 (live crawl, 2026-12-02)

- **HTTP 500 on `/hedge/venue`, `/hedge/board`, `/result/[id]` again, while the pages still drew in full.** The round 2 screenshot of `/hedge/board` shows every card, so the server answered 500 and the browser rendered the page itself. That is Next.js's SSR shell failure path (`app-render.js`: an error outside any Suspense boundary sets `res.statusCode = 500` and the client renders from the inlined RSC payload). The only thing outside Suspense that every dynamic route shared, and `/` and `/about` only ran at build time, was `HyetraWalletProvider` in the root layout: `@solana/wallet-adapter-react` imports `@solana/web3.js`, which `next.config.ts` marks server-external, so each request-time render loaded web3.js (and `rpc-websockets`, `jayson`, `bigint-buffer`) inside the function. Fix: the provider left the layout. `components/wallet-panel.tsx` wraps `WalletStatus` (the only `useWallet` consumer) in its own provider, and `components/wallet-slot.tsx` loads it with `next/dynamic` and `ssr: false`; `hedge-flow.tsx` and `result-actions.tsx` use the slot. No server render loads web3.js now unless real mode is on. Connect stays click-only, `autoConnect={false}` kept. If a 500 survives, the Vercel function log for `/hedge/board` names the module.
- **"Sample data" three times on `/result/alsancak-harbour-fair`.** The header sentence ("Sample market: ... an example record") stays as the one notice. The claim panel label is now "Example organizer balance, USDC", the wallet box is titled "Wallet" in sample mode, and its idle line says connecting is optional and nothing asks the wallet to sign.

## QA round 3 (proof findings, 2026-12-02)

- **`bigint: Failed to load bindings, pure JS will be used` in `npm run proof`.** Root cause: the devnet proof loaded `lib/solana.ts`, which builds a web3.js `Connection` only to call `getSlot` and `getAccountInfo`; web3.js pulls `bigint-buffer`, whose native addon is not compiled on the build image (`node_modules/bigint-buffer/build/` is absent), so it printed the warning on load. Fix: `lib/chain-pulse.ts` does those two reads as plain JSON-RPC through `fetchJson` (timeout, one retry, URL never echoed). `scripts/proof.mjs` and `/about` load it instead of `lib/solana.ts`, which re-exports it. web3.js now loads only in real mode (market proof with a signer, real adapter, result page reads). If a signer is configured, the warning can still appear from the market proof; it is harmless (pure JS fallback).
- `lib/net.ts` `fetchJson` now also retries once on HTTP 429, after a 400 ms pause, since the public devnet RPC rate-limits.
- `proof market` and `proof traction` stay as listed below: configuration and a not-built feature, not request-shape bugs.

## QA round 4 (proof findings repeated, 2026-12-02)

- The crawl reported only the same two proof lines (`market`, `traction`). No request was made and none failed: `scripts/proof.mjs` skips the market proof because `DEMO_SIGNER_SECRET_KEY` is absent (`lib/adapter-select.ts` then serves the fake adapter and every surface says "Sample data" in one calm line), and traction has no counter because this deployment has opened no markets. Counting program-wide pm-AMM activity instead would report other teams' volume as ours, so it was not built. Both stay under "QA: external findings"; the operator action is to set `DEMO_SIGNER_SECRET_KEY` and `ADAPTER_MODE=real` on Vercel, after which the market proof runs and a traction counter becomes meaningful.

## QA round 5 (live-site pass round 1, proof findings repeated, 2026-12-02)

- Same two proof lines (`market`, `traction`), no console, pageerror, request, visible or data findings. Rechecked: `scripts/proof.mjs` makes no request for either line when `DEMO_SIGNER_SECRET_KEY` is absent, so there is no failing request shape to fix, and both lines describe that state truthfully. The crawl screenshot of `/hedge/board` shows the sample state as one muted line per card ("Seed market price"), no banner. No code changed; the operator action is unchanged: set `DEMO_SIGNER_SECRET_KEY` (funded devnet keypair, JSON array of 64 numbers) and `ADAPTER_MODE=real` on Vercel, then redeploy.

## QA round 6 (live-site pass round 1, proof findings repeated, 2026-12-02)

- Same two proof lines again (`market`, `traction`), no other finding kinds. Rechecked `scripts/proof.mjs` lines 161 to 181: neither line sends a request when `DEMO_SIGNER_SECRET_KEY` is absent, so there is no request shape, status code or retry path to fix. The crawl screenshot of `/hedge/board` shows the sample state as one muted "Seed market price" line per card and a live Open-Meteo recount ("8 recounted from Open-Meteo just now, 0 on the seed forecast"), no banner. No app code changed. These two lines will repeat on every crawl until the operator sets `DEMO_SIGNER_SECRET_KEY` (funded devnet keypair, JSON array of 64 numbers, about 0.5 devnet SOL) and `ADAPTER_MODE=real` on Vercel and redeploys; another code pass cannot clear them.

## QA round 7 (live-site pass round 1, proof findings repeated, 2026-12-02)

- Same two proof lines (`market`, `traction`), no other finding kinds. `lib/config.ts` still reads `DEMO_SIGNER_SECRET_KEY` as unset on this deployment, and `scripts/proof.mjs` (lines 86, 161 to 181) sends no request for either line in that state, so there is no request shape, status or retry path to fix. No app code changed. Operator action unchanged: set `DEMO_SIGNER_SECRET_KEY` (funded devnet keypair, JSON array of 64 numbers) and `ADAPTER_MODE=real` on Vercel, then redeploy.

## QA round 8 (live-site pass round 1, proof findings repeated, 2026-12-02)

- Same two proof lines (`market`, `traction`), no other finding kinds. Rechecked `lib/config.ts` line 39, `lib/adapter-select.ts` lines 68 to 75 and `scripts/proof.mjs` lines 86, 161 to 181: with `DEMO_SIGNER_SECRET_KEY` unset neither proof sends a request, so there is no request shape, status or retry path to fix, and both lines state that truthfully. No app code changed. This is configuration on Vercel, not code: set `DEMO_SIGNER_SECRET_KEY` (funded devnet keypair, JSON array of 64 numbers, about 0.5 devnet SOL) and `ADAPTER_MODE=real`, then redeploy. Further code passes cannot clear these two lines.

## QA round 9 (live-site pass round 1, proof findings repeated, 2026-12-02)

- Same two proof lines (`market`, `traction`), no console, pageerror, request, visible, data or asset findings. Rechecked `scripts/proof.mjs` lines 86, 161 to 181: with `DEMO_SIGNER_SECRET_KEY` unset neither proof sends a request, so there is no request shape, status or retry path to fix, and both lines describe that state truthfully. The crawl screenshot of `/` shows the diagonal hero, the live 3D gauge and the sample settlement in one muted sentence ("this outcome is a sample record until the on-chain resolver ships"), no banner. No app code changed. Operator action unchanged: set `DEMO_SIGNER_SECRET_KEY` (funded devnet keypair, JSON array of 64 numbers, about 0.5 devnet SOL) and `ADAPTER_MODE=real` on Vercel, then redeploy. Another code pass cannot clear these two lines.

## QA round 10 (live-site pass round 1, proof findings repeated, 2026-12-02)

- Same two proof lines (`market`, `traction`), no other finding kinds. `scripts/proof.mjs` lines 86 and 161 to 181 are unchanged: with `DEMO_SIGNER_SECRET_KEY` unset neither proof sends a request, so no request shape, status or retry path exists to fix. The crawl screenshot of `/hedge/board` shows eight live Open-Meteo recounts and one muted "Seed market price" line per card, no banner. No app code changed. Operator action unchanged: set `DEMO_SIGNER_SECRET_KEY` (funded devnet keypair, JSON array of 64 numbers, about 0.5 devnet SOL) and `ADAPTER_MODE=real` on Vercel, then redeploy.

## QA round 11 (live-site pass round 1, proof findings repeated, 2026-12-02)

- Same two proof lines (`market`, `traction`), no other finding kinds. `scripts/proof.mjs` lines 86 and 161 to 181 are unchanged: with `DEMO_SIGNER_SECRET_KEY` unset (`lib/config.ts` line 39) neither proof sends a request, so there is no request shape, status or retry path to fix, and both lines state that truthfully. No app code changed. Operator action unchanged: set `DEMO_SIGNER_SECRET_KEY` (funded devnet keypair, JSON array of 64 numbers, about 0.5 devnet SOL) and `ADAPTER_MODE=real` on Vercel, then redeploy. A code pass cannot clear these two lines.

## QA round 12 (live-site pass round 1, proof findings repeated, 2026-12-02)

- Same two proof lines (`market`, `traction`), no other finding kinds. Rechecked `lib/config.ts` line 39, `lib/adapter-select.ts` lines 68 to 75 and `scripts/proof.mjs` lines 86 and 161 to 181: with `DEMO_SIGNER_SECRET_KEY` unset neither proof sends a request, so there is no request shape, status or retry path to fix, and both lines state that truthfully. No app code changed. Operator action unchanged: set `DEMO_SIGNER_SECRET_KEY` (funded devnet keypair, JSON array of 64 numbers, about 0.5 devnet SOL) and `ADAPTER_MODE=real` on Vercel, then redeploy.

## QA: external findings

- `proof market: Not run in this build: DEMO_SIGNER_SECRET_KEY is not configured.` Configuration, not code: the deployment has no funded devnet demo signer, so the app runs the fake adapter and labels results "Sample data". Fix: set `DEMO_SIGNER_SECRET_KEY` (JSON array of 64 numbers, funded with about 0.5 devnet SOL) and `ADAPTER_MODE=real` on Vercel.
- `proof traction: Not run in this build: DEMO_SIGNER_SECRET_KEY is not configured, so this deployment opened no market on chain and there is nothing to count.` (Earlier wording: "no on-chain traction counter exists yet".) The missing counter was the code part and is now built: `lib/traction.ts` derives the demo signer's public key from `DEMO_SIGNER_SECRET_KEY` (last 32 bytes, base58) and counts its confirmed devnet transactions with `getSignaturesForAddress` (plain JSON-RPC, no web3.js); `scripts/proof.mjs` runs it after the market proof. What remains is the same external dependency as the market proof: with no signer configured the deployment put nothing on chain, so the line now says that instead. It counts transactions (opens, buys, token account setup), not decoded pm-AMM volume or fees; decoding market accounts with the IDL or a Helius webhook on the pm-AMM program is the next step.
- `bigint: Failed to load bindings, pure JS will be used`. Fixed in QA round 3 for the keyless build (the proof no longer loads web3.js). With a signer configured, the market proof loads web3.js and the `bigint-buffer` native addon warning may return; it falls back to pure JS and fails nothing.

You are picking up a running Next.js 15 app. Read `IDENTITY.md`, then this file, then `CLAUDE.md` and `DEMO.md`. Keep `npm run build` green after every change.

## Goal (Phase 5)

Frontend pass, diagonal scene and submission package: the 90 second DEMO path looks like a funded product on first sight, with an L7 poster first screen, K6 signature interactions 2 and 3, M2 entrance plus a diagonal route wipe, five scene slots, and README, SUBMISSION.md and DELIVERY.md ready to paste.

## Status (Phase 5)

Written with Read, Write, Edit, Glob and Grep only. Nothing was installed, built, tested, run or viewed in a browser by the agent. Every runtime and visual claim below is unverified until the runner reports `npm install`, `npm run build`, `npm test` and the human compares the live site with the BEFORE shots.

- Slice A, structure: done. One CTA hero, one-liner, footer reduced to a sentence and four links, Security section on `/about#security`, Button primitive in the mobile menu, heading scale (`lg:text-poster`, `sm:text-display`), result stat tiles turned into a definition list, board numbers inside sentences.
- Slice B1, motion: done. `hyetra-slide` (M2) applied by `components/entrance.tsx` after mount on client navigations only; `hyetra-angle` eases the hero diagonal on load; `hyetra-wipe` wipes the main area along the diagonal on client navigations (`components/route-wipe.tsx`); all three off under reduced motion.
- Slice B2, kit: done in code. Interaction 1 kept and given Turn left, Turn right, Reset view buttons; interaction 2 in the hedge step preview and on result pages (`GaugeFocus`); interaction 3 in `components/gauge-camera.tsx`.
- Slice B3, scene slots: done. scene-2 redrawn near square (800 x 760), scene-4 (1200 x 500) and scene-5 (720 x 720) new.
- Slice B4, simplification: done. Problem detail, open markets list, board reading notes, `/about` method cards and trust list fold behind one-line `details` (`.hyetra-fold`).
- Slice C, package: done. README rewritten, SUBMISSION.md new, DELIVERY.md trimmed, `docs/SCREENSHOTS.md` new, traction PROOF block added to `scripts/proof.mjs`, README and SUBMISSION.md.

## Decisions (Phase 5)

- **Entrance without hidden server HTML.** The old `.hyetra-enter` played a CSS animation from opacity 0 on first paint. Now `Entrance` adds `.hyetra-slide` in a layout effect only when `markHydrated()` has run, which `RouteWipe` calls after the first page hydrates (React runs child effects before parent effects, so the first page is never animated). Server HTML is always visible and in place; the slide plays on client navigations.
- **Three keyframes.** The spec names M2 plus the diagonal ease; the route wipe along the diagonal needs its own clip-path keyframe (`hyetra-wipe`). All three are `hyetra-` prefixed and disabled under reduced motion. No IDENTITY axis changed, so no Amendments line was added.
- **The L7 split** is a full-bleed `.hyetra-split` layer (`clip-path: polygon(56% 0, 100% 0, 100% 100%, 44% 100%)`) behind the hero from lg up. The copy column is 46% wide and the gauge column fills the rest; the seam the eye sees is the clip-path, not a grid. Below lg the gauge block stacks under the copy with `.hyetra-stack-cut`.
- **Gauge materials.** Base, water, ticks and ring markers use `meshBasicMaterial` so they render the exact token colors; only the glass tube and the funnel take light (GROUND and ACCENT lights). On the chartreuse block the water is INK; on white or SURFACE it is ACCENT.
- **Camera across routes.** `HedgeFlow` remounts per step (keyed by query), so a camera move needs a starting point: `usePreviousView` reads the last viewpoint from `sessionStorage` (`hyetra:gauge-view`) and `CameraRig` starts there and eases to the step's viewpoint (venue and date overview; threshold, cover and results close).
- **Footer security block** moved to `/about#security` (chain, pm-AMM program with copy and explorer link, registry status, wallet line, source). The footer links to it as "Security".
- **CLAUDE.md says never touch `public/`**; this phase's spec asks for `public/illustrations/scene-2.svg`, `scene-4.svg` and `scene-5.svg`, so those three files were written. Nothing else under `public/` changed (`public/__farm.txt` untouched).
- **No LICENSE file exists** in the repo, so README names no license. Add one (for example MIT) if the repo should be reusable.
- **Ask-first answers.** New dependencies: none. New env variables: none. New routes: none. `.env.example` already lists every key read in `lib/config.ts` and `lib/brand-files.ts`; `.farm-live.json` unchanged.

## SVG fallback slots (Phase 5)

`public/brand/` holds no rasters, so every slot renders its SVG from `public/illustrations/`:

| Slot | Route | Placed in | Size |
| --- | --- | --- | --- |
| scene-1 | `/` (gauge stand-in while loading, without WebGL, or after a WebGL error; also inside `GaugeFocus` on `/hedge/*` and `/result/*`) | `components/rain-gauge-stage.tsx` (`GaugeFallback`) | 960 x 640 |
| scene-2 | `/hedge/venue` and the problem section of `/` | `components/hedge-flow.tsx`, `app/page.tsx` | 800 x 760 |
| scene-3 | `/hedge/cover` | `components/hedge-flow.tsx` | 960 x 720 |
| scene-4 | `/result/[id]` (seed ids and `draft`) | `app/result/[id]/page.tsx` (`ResultScene`) | 1200 x 500 |
| scene-5 | not found page and the empty board state | `app/not-found.tsx`, `components/market-board.tsx` | 720 x 720 |

All five are on their SVG fallback.

## Failed attempts (Phase 5)

None. No error was hit twice, because nothing could be run.

## Files changed (Phase 5)

New: `components/entrance.tsx`, `components/route-wipe.tsx`, `components/gauge-camera.tsx`, `public/illustrations/scene-4.svg`, `public/illustrations/scene-5.svg`, `SUBMISSION.md`, `docs/SCREENSHOTS.md`, `.farm-delta.md`, `.farm-commits.json`.

Edited: `app/globals.css`, `app/layout.tsx`, `app/page.tsx`, `app/about/page.tsx`, `app/not-found.tsx`, `app/hedge/[step]/page.tsx`, `app/result/[id]/page.tsx`, `components/header-nav.tsx`, `components/hedge-flow.tsx`, `components/market-board.tsx`, `components/loading-blocks.tsx`, `components/rain-gauge-canvas.tsx`, `components/rain-gauge-stage.tsx`, `public/illustrations/scene-2.svg`, `scripts/proof.mjs`, `README.md`, `DELIVERY.md`, `SECURITY.md` (registry id now shown on `/about#security`), `HANDOFF.md`.

Untouched by rule: `contracts/programs/app/src/lib.rs`, `lib/adapter-real.ts`, `lib/helius.ts`, `lib/pmamm.ts`, `lib/net.ts`, `app/api/**`, `components/wallet-provider.tsx`, `components/wallet-status.tsx`, `lib/wallet-state.ts`, `IDENTITY.md`, `public/__farm.txt`. Connect stays click-only; the plain-language buy line (`data-testid="buy-plain-line"`) and the Helius line on `/result/draft` are unchanged.

## Commands run (Phase 5)

None, read and edit tools only.

## Open questions (Phase 5)

- **R3F typing.** `components/gauge-camera.tsx` reads `useThree((s) => s.controls)` (set by `OrbitControls makeDefault`) through an `unknown` cast, and `rain-gauge-canvas.tsx` uses the dashed props `rotation-x` and `rotation-y`. Both are standard R3F 9 usage but unverified against the installed types. If the build rejects either, the shortest fix is a `useRef<Group>` on the outer group with the tilt set in an effect.
- **Entrance timing.** `Entrance` uses `useLayoutEffect`; React 19 does not warn about it during server rendering, but if a warning shows in the build log, switching to `useEffect` costs one frame on client navigations.
- **Global `p { max-width: 72ch }`** in `app/globals.css` caps body measure everywhere. If a paragraph inside a wide flex row looks short, give it `max-w-none`.
- **Form field order and limits** in SUBMISSION.md follow the record, not the live form; the builder confirms both on the form.
- Carried from Phase 4: the registry redeploy (top line), swap priority fee args, the SDK pin, browser signing, `claim_real`.

## Spec check (Phase 5, by reading files)

Met:
- `.farm-delta.md`: 12 Diagnosis items (each with a shot path), 21 Changes rows (11 A, 10 B), 2 Kept rows; every proof-gone string Greps to 0 outside `.farm-delta.md` and HANDOFF.md, every proof-new string has 1 or more hits (counts recorded in the file).
- Dead hexes and banned keyframe names under `app/`, `components/`: 0. `role="tablist"`, `animate-pulse`, `--delay`, `--d:`, `rounded-xl`, `rounded-full`, `backdrop-blur`, `mask-image`, `CopyChip`, `Reveal`, `font-mono`: 0.
- `app/layout.tsx:2` `import { Manrope, Unbounded } from "next/font/google";`. `app/globals.css` hexes are only the token values (`:root` and `@theme`).
- Header brand link `components/site-header.tsx:12-15`: one `<BrandMark size={30} />` and one text node; no other mark in the header.
- Bare `<button`, `<input`, `<select`: only `components/ui/input.tsx:7`.
- Home (`app/page.tsx`): `.hyetra-split` clip-path layer, `hidden lg:block`, copy column then `.hyetra-stack-cut` gauge block, which stack below lg; the one-liner "Open-air event organizers get a rain hedge: the price comes from the weather forecast, the payout from observed rainfall."; one CTA `href={`/hedge/${FLOW_STEPS[0].slug}`}`; footer links to the repo and the hackathon in `app/layout.tsx`.
- Routes: `/` to `app/page.tsx` (brand link), `/hedge/[step]` to `app/hedge/[step]/page.tsx` ("Price a hedge"), `/hedge/board` ("Market board"), `/result/[id]` to `app/result/[id]/page.tsx` ("Last settlement"), `/about` to `app/about/page.tsx` ("Method" and footer "About"), all in `components/header-nav.tsx`.
- Five slots with literal n, alt, width, height (table above); the SVGs are strict XML without comments or double hyphens.
- Keyframes `hyetra-slide`, `hyetra-angle`, `hyetra-wipe`; reduced motion block at the end of `app/globals.css`; nothing is server-rendered at opacity 0 (Entrance and RouteWipe add classes after mount).
- Kit: every three.js import sits in a `"use client"` file (`rain-gauge-canvas.tsx`, `gauge-camera.tsx`); the canvas loads through `next/dynamic` with `ssr: false` in `rain-gauge-stage.tsx`, inside `GaugeBoundary` with the scene-1 fallback; `frameloop="demand"`; buttons for every drag.
- README: two sentence top, live URL and DEMO step, Try it in 60 seconds, mermaid of real modules, five command quickstart, addresses table with "Registry not deployed in this build", the bounty table with the three exact names and prizes, the honest source line in the UI's words, built during the hackathon, open source list, AI use. Zero video mentions and zero placeholder hits in README.md, SUBMISSION.md, docs/.

Not met or unverified:
- Build, tests, proof and every visual claim (360, 768, 1280 px, Lighthouse) are unverified.
- Whether the live deployment runs with the funded demo signer is unknown from here; README describes both labels instead of claiming one.
- No LICENSE file (see Decisions).

## Next best step (Phase 5)

Runner: `npm install`, `npm run build` (one repair round), `npm test`, `npm run proof`. Human: compare the live site with the BEFORE shots at 360, 768 and 1280, walk DEMO.md steps 1 to 8 in a private window, then the judge rounds and Phases 6 and 7 (freeze and tag in Phase 7).

## Manual submit checklist

- [ ] Record the 90 second demo video and paste its link into the form.
- [ ] Opt in to the pm-AMM bounty and the Helius bounty on the Submit Project form before Tuesday 8 December 2026, 16:00 ET.
- [ ] Write the Helius account email in "How can judges reach you?" (the builder chooses which email).
- [ ] Confirm the team on the form (solo or invite teammates).
- [ ] Deploy the registry: `anchor keys sync && anchor build && anchor deploy --provider.cluster devnet`, then set `NEXT_PUBLIC_PROGRAM_ID` and update `SECURITY.md` and the README addresses table.
- [ ] Optional: upload the Marka rasters to `public/brand/` (`logo.png`, `scene-1.png` to `scene-5.png`); the slots pick them up at build time.
- [ ] Optional: add a LICENSE file.

---

# Phase 4 (history)

## Goal (Phase 4)

Sponsor proof, second wow, responsive polish, security pass. DEMO step 5 visibly depends on both sponsor calls (pm-AMM open and buy, Helius priority fee line). New DEMO step 8, the model against market board at `/hedge/board`, runs on a real ensemble recount. Mobile nav, overflow, metadata, wallet, contract and web hygiene.

## Status (Phase 4)

All seven slices written by reading and editing files only. Nothing was installed, built, tested or run. Every runtime claim is unverified until the runner reports. One shell call was made by mistake (`wc -l tests/core.test.ts`, read only, no effect); everything else used Read, Write, Edit, Glob and Grep.

- Slice 1, sponsor rows: done. pm-AMM audited (below). `lib/helius.ts` new, wired into `realAdapter.buy`. README bounty table, `DELIVERY.md`.
- Slice 2, market board (DEMO step 8): done. `/hedge/board` under the existing `app/hedge/[step]/page.tsx`, `components/market-board.tsx`.
- Slice 3, responsive: done. Mobile disclosure nav, copy controls for long strings, 44 px touch targets.
- Slice 4, landing and metadata: done. Hero names Hyetra, the organizer and what shipped; Open Graph and Twitter metadata; OG image text.
- Slice 5, wallet hygiene: done. Connect is click-only (documented gate), plain-language buy line, program id with copy and explorer link, footer About and Security block.
- Slice 6, registry re-audit: done, bytecode changed (see the top line).
- Slice 7, web sweep and `SECURITY.md`: done.

## Decisions (Phase 4)

- **pm-AMM audit.** `@pm-amm/sdk` is imported with a dynamic `import("@pm-amm/sdk")` in `loadCtx` (`lib/adapter-real.ts`, around line 140) and called at real call sites: `Client.fromProvider` (same function), `sdkCall(c, "createMarket", ...)` in `realAdapter.openMarket`, `sdkCall(c, "swap", ...)` in `swap()` used by `realAdapter.buy`, `sdkCall(c, "claimWinnings", ...)` in `realAdapter.claim`. `@solana/web3.js` is imported at the top of the same file and used for `Transaction`, `ComputeBudgetProgram`, `sendRawTransaction`. `lib/pmamm.ts` does not import the SDK (our own quote math); README and `/about` now say so. Copy that claimed on-chain settlement was corrected in README ("Solana" bullet) and `app/about/page.tsx` ("Solana" card, trust list).
- **Depth tests.** Deleting `lib/adapter-real.ts` breaks DEMO step 5: `lib/adapter-select.ts` imports `realAdapter` from it, so the build fails; with the import removed, `getAdapter()` returns `fakeAdapter` and the cover step and `/result/draft` say "Sample data". Deleting `lib/helius.ts` breaks the step 5 result line and the RPC label: `lib/adapter-real.ts` imports `getPriorityFeeEstimate` and `rpcInUse` from it (fee and `rpc` on the buy result), and `app/result/[id]/page.tsx` imports `feeFromQuery`, `priorityFeeLine` and `rpcInUse` for the "Priority fee ... (Helius)" or "Public devnet RPC, no priority fee estimate" line.
- **Helius wiring.** `getPriorityFeeEstimate([PMAMM_PROGRAM_ID, market])` runs before the buy. It goes through `fetchJson` in `lib/net.ts`, which is the repo's timeout and one-retry wrapper; the spec named `lib/http.ts`, but that file holds the route helpers (`errorJson`, `readBody`), so `lib/net.ts` is the honest match. The response is checked by `PriorityFeeResponseSchema` (zod) and errors are `CoreError` codes from `lib/errors.ts`. The estimate is cached 60 s per account key set (`PRIORITY_FEE_CACHE_TTL_MS`). A compute unit price instruction is prepended to the YES and NO token account transaction that `ensureOutcomeAccounts` builds itself, and handed to `send.swap` as `preInstructions` plus `computeUnitPriceMicroLamports`. Whether the SDK's swap honours those two args is unverified (listed in the file header); if it ignores them, the swap goes out unchanged. The buy result carries `priorityFeeMicroLamports` and `rpc` (`BuyResult` in `lib/types.ts`, `BuyResultSchema` in `lib/schemas.ts`, checked in the buy route before the response). The values reach `/result/draft` as `fee` and `rpc` query params.
- **No two bounties share a seat.** Portfolio: `1st Place` (main track), `Best use of the pm-AMM by PREDICT Spark` (sponsor bounty), `Free Helius RPC for All Hackathon Participants` (the `rpc` seat).
- **Dropped: OrbitFlare, "Free RPC for All Hackathon Participants".** expectedValueUsd: null. It takes the same `rpc` seat as Helius, and Helius is already wired into step 5 (`lib/helius.ts`), so a second RPC provider would be a decorative row. Shortest path to restore: none advised; it would need a second provider behind `SERVER_RPC_URL`.
- **Second wow selection.** Of the features not shipped yet: the resolver script needs an authority key (not allowed on Vercel, outside this phase); live pm-AMM account decoding needs the IDL (outside this phase); the model against market board is the most visible per hour and needs no new seat, provider, dependency or env. Chosen: the board, as the slug `board` under `/hedge/[step]` (no new top-level route).
- **Board data path.** `BoardData` in `app/hedge/[step]/page.tsx`: `getAdapter().listMarkets()` for the price, `fetchForecastSeed` per open market (server cache 10 minutes, so reloads skip Open-Meteo), `boardRow` and `gapBadge` in `lib/data.ts` on top of `modelGap` and `GAP_ALERT`. A failed recount keeps the seed `modelNow` and the card says "Seed forecast". The page reads `searchParams` before the board branch so `/hedge/board` renders per request instead of once at build.
- **Progress indicator.** `FlowProgress` (exported from `components/hedge-flow.tsx`) shows the four steps plus a separate "Market board" stop, on every step and on the board.
- **Header nav.** The dead "Open markets" link (`/#markets`) is gone. "Market board" points at `/hedge/board`. Below `md` a "Menu" button (`aria-expanded`, `aria-controls`, `md:hidden`) opens a panel with all four routes (Price a hedge, Market board, Last settlement, Method); above `md` the inline nav stays.
- **Touch targets.** The `sm` button size is now `h-11` in `components/ui/button.tsx`, so every button is at least 44 px. Inputs were already `h-14`.
- **Long strings.** New `CopyValue` in `components/result-actions.tsx`: truncated below `md` with the full value in `title`, `break-all` from `md`, a copy button and an explorer link. Used for the market address, both signatures, the Open-Meteo URL and the pm-AMM program id on `/result/[id]`, and the program id on the cover step.
- **Wallet connect gate.** `components/wallet-status.tsx`: the effect that calls `connect()` runs only when `pending` is set, and `pending` is set only in `start()`, the "Connect <wallet>" onClick. On mount it is null; a wallet name restored from localStorage sets `wallet` but never `pending`. Comment added above the effect. `autoConnect={false}` kept in `components/wallet-provider.tsx`.
- **Signing grep.** `connect(`: only the gated effect. `signTransaction` and `signAllTransactions` appear only in `lib/adapter-real.ts` as the server-side keypair wallet handed to the Anchor provider (the demo signer), never a browser wallet. `requestAccounts`, `signMessage`, `eth_sign`, `personal_sign`, approve or delegate calls: zero hits in `app/`, `components/`, `lib/`.
- **Registry fixes (Anchor).** Access control: `register_market` is open by design (any signer becomes the record's authority) and now says so; the authority key was added to the PDA seeds so a stranger's record cannot take the resolver's address (before this, a stranger could register a pm-AMM market first and block the real registration). `record_observation` keeps `has_one = authority` with a `Signer`, and the seeds now include the authority too. Events: `MarketRegistered` and `ObservationRecorded` (with the hash and `Clock::get()?.slot`) added; the slot was not stored before. Replay: a second `record_observation` already failed on `AlreadySettled`; the check moved into the pure `check_not_settled`. New input checks: coordinates in range and a YYYYMMDD date (`check_registration`). Tests in `#[cfg(test)]`: `check_not_settled_blocks_a_second_observation`, `check_registration_rejects_bad_coordinates`, `check_registration_rejects_bad_date`, `check_registration_keeps_probability_and_threshold_rules`, `rained_is_strictly_above_the_line`, `authority_seed_gives_each_signer_its_own_record`. `declare_id!` stays the System Program placeholder: `anchor keys sync` is the human's step and `NEXT_PUBLIC_PROGRAM_ID` carries the id.
- **Token flow answers (registry).** Measured deposit deltas: not applicable, the program takes no deposits (no token CPI, no `transfer`, no `invoke`). Withdraw access: not applicable, nothing can be withdrawn; no instruction moves lamports or tokens out of any account. Caller-supplied `from`: not applicable, there is no transfer source argument; the only lamports that move are the rent of one fixed-size `VenueMarket` account (`space = 8 + VenueMarket::SIZE`), paid by the signing `authority` through Anchor `init`. All three are proven by `contracts/programs/app/src/lib.rs`, which imports only `anchor_lang::prelude::*` and has two instructions.
- **Ask-first answers (defaults taken).** New dependencies: none. New env: `HELIUS_PRIORITY_FEE_LEVEL` only (optional, server-only, in `lib/config.ts` and `.env.example`). New routes: none (board is a slug of `/hedge/[step]`). Schema: `RainMarket` unchanged; `BuyResult` extends `AdapterResult` with two optional fields. `.farm-live.json` unchanged.

## Failed attempts (Phase 4)

None. No error was hit twice, because nothing could be run.

## Web hygiene sweep (Phase 4, greps over `app/`, `components/`, `lib/`)

- Secrets: `sk-|PRIVATE_KEY|SECRET_KEY|HELIUS_RPC_URL|64 hex|long base64` finds `DEMO_SIGNER_SECRET_KEY` and `HELIUS_RPC_URL` only in `lib/config.ts`, `lib/adapter-real.ts`, `lib/adapter-select.ts` and comments in `lib/helius.ts` and `lib/solana.ts`, all server only. No `"use client"` file imports `lib/config.ts`, `lib/helius.ts`, `lib/net.ts` or `lib/adapter-real.ts` (client files: `components/{wallet-status,hedge-flow,header-nav,market-board,result-actions,wallet-provider,state-blocks,rain-gauge-stage,rain-gauge-canvas}.tsx` and the four `error.tsx`; `market-board.tsx` imports only the `BoardRow` type from `lib/data.ts`). `NEXT_PUBLIC_PMAMM_PROGRAM_ID`, `NEXT_PUBLIC_PROGRAM_ID`, `NEXT_PUBLIC_BRAND_FILES` are public by nature (program ids, image names).
- Helius URL redaction: `lib/helius.ts` passes `SERVER_RPC_URL` only to `fetchJson`, whose hints name the label "Helius priority fee API" and never the URL; the failure log prints only the error code. `lib/solana.ts` hands the URL to `Connection`; any web3.js error from it is caught in callers (`getChainPulse` callers, `readUsdcBalance`, `sdkCall`) and replaced by our own hint through `toApiError`, so the URL does not reach a response body.
- Links: every `target="_blank"` carries `rel="noopener noreferrer"` (fixed in `components/hedge-flow.tsx` and `components/wallet-status.tsx`; new ones in `components/result-actions.tsx` and `app/layout.tsx`).
- Mixed content: `http://` appears once, the SVG namespace in `app/icon.svg` (not a request). `next.config.ts` has none.
- Forms and fetch: no `<form>`. `fetch` in `lib/api.ts` posts to `/api/markets/*`; `lib/weather.ts` calls Open-Meteo; `lib/net.ts` calls the pm-AMM faucet, Open-Meteo, Helius and the Solana RPC. All four third parties are named on `/about` ("Services this app calls").
- `process.env`: `lib/config.ts` and the build-time `lib/brand-files.ts` only; every key is in `.env.example`.
- `useSearchParams`: zero uses. Runtime file writes: zero.
- Console: zero `console.` in `app/` and `components/`; the `[core]` logs in `lib/` are server-side step logs.

## Note for the builder's demo video

A fresh domain such as hyetra.vercel.app can trigger a wallet scanner warning (Phantom, Blowfish style) that no code change can remove; it is expected to persist until the domain has a history. The builder's recording must show the full wallet flow (connect after the click, no signature request, the buy signed by the devnet demo signer, the result page with the Helius line) so judges can score it without connecting a wallet cold.

## Files changed (Phase 4)

New: `lib/helius.ts`, `components/market-board.tsx`, `DELIVERY.md`, `SECURITY.md`.

Edited: `lib/config.ts`, `lib/types.ts`, `lib/schemas.ts`, `lib/adapter.ts`, `lib/adapter-real.ts`, `lib/data.ts`, `lib/flow.ts`, `app/api/markets/[id]/buy/route.ts`, `app/hedge/[step]/page.tsx`, `app/result/[id]/page.tsx`, `app/about/page.tsx`, `app/page.tsx`, `app/layout.tsx`, `app/opengraph-image.tsx`, `components/hedge-flow.tsx`, `components/result-actions.tsx`, `components/header-nav.tsx`, `components/loading-blocks.tsx`, `components/wallet-status.tsx`, `components/ui/button.tsx`, `contracts/programs/app/src/lib.rs`, `contracts/README.md`, `tests/core.test.ts` (12 new tests), `.env.example`, `README.md`, `DEMO.md`, `HANDOFF.md`, `.farm-commits.json`.

## Commands run (Phase 4)

None by the agent apart from the accidental read-only `wc -l`. The runner must run: `npm install`, `npm run build`, `npm test`, `npm run proof`, then `cd contracts/programs/app && cargo test` (or `anchor test` once a validator is available), then the Vercel redeploy and the DEMO.md walk of steps 1 to 8 at 360, 768 and 1280 px.

## Open questions (Phase 4)

- **Swap priority fee args are unverified** (severity low). `send.swap` receives `preInstructions` and `computeUnitPriceMicroLamports`; if the installed SDK ignores both, only the token account transaction carries the Helius price. Shortest fix: read the SDK swap signature after install and, if it offers an instruction builder, build the swap transaction in `lib/adapter-real.ts` with the price instruction first.
- **The token account transaction is skipped** when neither the create result nor `fetchMarket` exposes the YES and NO mints (`token_accounts_skipped`). Then the fee rides only on the swap args above. The result line still prints the estimate the buy requested.
- **Registry not deployed** (severity medium for the bounty story, none for the demo). The app never calls it. Shortest path: the redeploy line at the top.
- **Registry authority** is per record, not global (severity low). Readers must derive the PDA with the resolver key they trust. A global admin config would need a third instruction and an init race fix; out of scope.
- **OG and Twitter image.** `app/opengraph-image.tsx` is the only image file; Next fills `og:image` from it and should carry it into `twitter:image`. If view-source shows no `twitter:image`, add `app/twitter-image.tsx` re-exporting the same component.
- **The pm-AMM program id literal** also appears in `tests/core.test.ts:185` as a sample base58 for `MarketIdSchema` (pre-existing), in README, `.env.example` and `SECURITY.md` (all docs). App code reads it only from `lib/config.ts`.
- **Wallet scanner warning** on a fresh domain is expected to persist (see the video note).
- Unchanged from Phase 3: `claim_real` unverified, SDK pin still `"latest"`, browser signing not built.

## Spec check (Phase 4, by reading files)

Met:
- `lib/helius.ts` exists; imported in `lib/adapter-real.ts` (`import { getPriorityFeeEstimate, rpcInUse } from "@/lib/helius"`) and called in `realAdapter.buy`; uses `fetchJson` from `lib/net.ts`; reads `HELIUS_ENABLED`, `HELIUS_PRIORITY_FEE_LEVEL`, `SERVER_RPC_URL` from `lib/config.ts` only. `.env.example` lists `HELIUS_PRIORITY_FEE_LEVEL=Medium`.
- README "Bounties" table with Bounty, Prize, Slots, Required tech, Code file, DEMO step; Bounty and Prize cells copied from the spec; both qualification quotes and the automatic `1st Place` line under it.
- `DELIVERY.md`: three sections with headings byte identical to the matrix, `entryMode:`, `action:`, `watch:` (1, 5, 5, all rows of DEMO.md), deadline Tuesday 8 December 2026, 4:00pm ET, and "Before submitting".
- DEMO.md rows 1 to 8, row 8 is `/hedge/board`. `app/hedge/[step]/page.tsx` handles `board` (`BOARD_SLUG`, `isHedgeRoute`) with `BoardSkeleton` (Suspense), `ErrorState` with "Load the board again" and `EmptyState` linking `/hedge/venue` (`components/market-board.tsx`). Header nav, home page (hero and "Open markets") and `/result/[id]` link `/hedge/board`.
- `components/header-nav.tsx` has `md:hidden`, `aria-expanded`, `aria-controls` and all four routes. Fixed widths: `min-w-[16rem]` (256 px) in `MemberBars`, otherwise only percentages and `max-w-*`. Long strings: `CopyValue` (title, break-all, copy), footer ids `break-all` with `title`. Buttons `h-11` or taller, nav and footer links `min-h-11`.
- `app/page.tsx` hero names Hyetra, the organizer, real Open-Meteo counts, a devnet pm-AMM market and seed-backed settlement, links `/hedge/venue`; every href resolves (`/hedge/venue`, `/hedge/board`, `/hedge/<step>`, `/result/<seed id>`). `app/layout.tsx`: title default "Hyetra: rain cover, priced by forecast", template `%s | Hyetra`, description about 137 characters, `openGraph` with title, description, siteName, url, `twitter.card: "summary_large_image"`, `metadataBase` kept. `app/opengraph-image.tsx` is 1200x630, token hexes only, renders "Hyetra" and "Rain cover, priced by forecast." `app/icon.svg` is a file convention picked up by Next.
- Every `EmptyState` on the demo path says what appears and how to trigger it (home, venue search, ensemble, result draft, not-found, about, board).
- Wallet items above; plain-language line above the buy button (`data-testid="buy-plain-line"` in `components/hedge-flow.tsx`) uses the live quote and the opened market address when there is one; footer About and Security block in `app/layout.tsx` reads ids from `lib/config.ts`.
- `SECURITY.md` four sections; the pm-AMM id matches `lib/config.ts` `KIT_PMAMM_PROGRAM_ID` and README; registry "not deployed yet" matches README (no id there).
- Tripwire greps over `app/`, `components/`, `lib/`: dead hexes zero; banned keyframes zero; one `@keyframes`, `hyetra-slide-in`; `backdrop-blur`, `--delay`, `--d:` zero; one `<BrandMark` (`components/site-header.tsx:13`); hex values only in `app/globals.css` and `app/opengraph-image.tsx`.
- Em dash, en dash, spaced double hyphen and banned words: zero across the repo outside `node_modules`, except the rules list in `CLAUDE.md:46`.

Not met or unverified:
- Build, tests (12 new TS tests, 6 new Rust tests), proof, devnet calls and the Helius call are unverified.
- Whether the SDK swap honours the priority fee args (above).
- Commit 7 of the plan (`sec(web)`) has no separate entry in `.farm-commits.json`: its only code changes (two `rel` values) are in files already listed in commits 2 and 5, and the sweep results are documented here with commit 8.
- Responsive behaviour at 360, 768 and 1280 px was checked by reading classes, not in a browser.

## Next best step

Phase 5, the frontend pass: K6 signatures 2 and 3 (the gauge in the `/hedge/*` preview driven by the fetched totals, and the step-linked camera move), then the runner's checklist above, then browser signing and the resolver script.

---

# Phase 3 history

## Goal (Phase 3)

Phase 3 (demo path end to end with real data): every DEMO.md step 1 to 7 has a real adapter path and a fallback branch in the same file. Claim (step 7) is real for a resolved on-chain market address and labelled simulated otherwise. Every demo route has a Skeleton, an ErrorState with retry and an EmptyState with a call to action. Open, buy and claim are idempotent and their buttons are disabled by pending state. A wallet state machine shows the transaction lifecycle.

## Status (Phase 3)

All five slices written. Nothing was installed, built, tested or run by the agent (no shell in this phase). Every runtime claim is unverified until the runner reports.

- Slice 1, write guards and idempotency: done. `lib/idempotency.ts`, `IdempotencyKeySchema` and `ClaimSchema` in `lib/schemas.ts`, `attemptKey` and `clearAttemptKey` in `lib/api.ts`, all three write routes wrapped, 3 new tests (schema key, same key runs once, failed run retried).
- Slice 2, state triad: done. `components/state-blocks.tsx`, four named skeletons, three new segment `error.tsx` files, `not-found.tsx` with `EmptyState`, empty branches on `/`, `/hedge/venue`, `/hedge/date` (and threshold, cover), `/result/[id]` and `/about`.
- Slice 3, wallet state machine: done. `lib/wallet-state.ts` (4 tests), `components/wallet-provider.tsx`, `components/wallet-status.tsx`, provider in `app/layout.tsx`, two packages pinned.
- Slice 4, real claim and balance: done, with the SDK call unverified (`claim_real` has never run). `realAdapter.claim`, `readUsdcBalance`, result page balance, DEMO.md per-step table.
- Slice 5, performance, reset and seed: done. Server forecast cache, client cache TTL, one fetching effect per step, `next/image` for the illustrations and the mark, seed signer check, `scripts/demo-reset.mjs`, `demo:reset` script.

## Decisions (Phase 3)

- **Persistence.** Chosen: row 1 for seeded reads (`lib/data/seed.json` through the adapter) plus row 4, the proof is the chain (market address and signatures travel in the `/result/draft` query and link to the explorer). No KV, no Postgres, so no `lib/store.ts` and no `schema:push` script. Rejected row 2 (KV): its only candidate use is a shared list of user-opened markets, which belongs to the later live-list decoding work and is not needed by any DEMO.md step, because the result page reads the market address and signatures from its query string. Rejected row 3. Reason: the module scope maps in `lib/adapter-real.ts` (`opened`), `lib/idempotency.ts` and `lib/forecast-seed.ts` are per-instance caches only and never the source of truth.
- **Idempotency is per instance.** `withIdempotency(scope, key, run)` (`lib/idempotency.ts:36`) shares one in-flight promise per key, returns the stored result on a repeat for 10 minutes, caps at 200 entries and never caches a thrown error. Two Vercel instances do not share it. The client adds a second guard: `HedgeFlow` keeps the open result of the current attempt in `openedRef`, so a retry after a failed buy skips the open and only re-sends the buy with the same key.
- **Client keys.** `attemptKey(scope, attempt)` (`lib/api.ts:39`) makes a `crypto.randomUUID()` once per attempt and stores it in `sessionStorage` under `hyetra:idem:<scope>:<flow query or market id>`; cleared on success. Without `randomUUID` (non secure context) it falls back to a time plus random string that still fits the schema.
- **Wallet limits.** Signing is done by the "Devnet demo signer" in this build. A connected wallet (Phantom, Solflare, detected through Wallet Standard with `wallets={[]}`) is shown as the organizer identity and is never asked to sign. A website cannot switch a wallet's network, so "Switch to devnet" disconnects and shows where the setting lives, then offers reconnect. `networkOk` reads the Wallet Standard `chains` list; Phantom and Solflare list devnet among their chains, so in practice `wrong-network` shows only for wallets that list chains without `solana:devnet`.
- **tx-rejected is reachable only with browser signing.** With the demo signer no wallet prompt opens, so the open, buy and claim lifecycles end in `tx-confirmed` or `tx-failed`. `classifyTxError` is unit-tested for the rejected case and ready for the browser signing step.
- **Reset is a no-op on chain.** Every open makes a fresh market address and the settled demo market is fixture data, so stale devnet state cannot change what the audience sees. `npm run demo:reset` only rewrites `fixtures/seed-state.json`. A funded signer is the only prerequisite.
- **Resolution stays seed-backed, resolver script is later.** Step 6 keeps the seed `status` and `observedMm` plus the live Open-Meteo read with the seed value as fallback.
- **Claim is real only when it can be.** `realAdapter.claim` (`lib/adapter-real.ts:438`) runs `send.claimWinnings` only for a base58 market address that is not a seed id, with an SDK that has the method, and a market account that does not say "not resolved". Seed ids, non addresses, a missing method, an unresolved market or a failed call go to `claim_fallback`, which delegates to `fakeAdapter.claim` and puts the reason in the note. `not_configured` (no usable signer) still propagates as an error.
- **Ask-first answers (defaults taken, no human available in this run).** New dependencies: exactly `@solana/wallet-adapter-react ^0.15.39` and `@solana/wallet-adapter-base ^0.9.27`, no `@solana/wallet-adapter-wallets`. New routes: none. New env variables: none, so `.env.example` and `.farm-live.json` are unchanged.
- **Images.** `SceneSlot` and `BrandMark` render through `next/image` with explicit width and height; SVGs pass `unoptimized` because the Next optimizer does not process SVG by default. The SVGs stay in `public/illustrations/`.

## Failed attempts

None in Phase 3. No error was hit twice, because nothing could be run.

## Files changed (Phase 3)

New:
- `lib/idempotency.ts`, `lib/wallet-state.ts`
- `components/state-blocks.tsx`, `components/wallet-provider.tsx`, `components/wallet-status.tsx`
- `app/hedge/[step]/error.tsx`, `app/result/[id]/error.tsx`, `app/about/error.tsx`
- `scripts/demo-reset.mjs`, `.farm-commits.json`

Edited:
- `lib/schemas.ts`, `lib/api.ts`, `lib/types.ts` (`balanceBefore`, `balanceAfter`), `lib/adapter.ts` (`signerAddress`), `lib/adapter-real.ts` (real claim, `signerAddress`), `lib/solana.ts` (`readUsdcBalance`), `lib/forecast-seed.ts` (cache), `lib/weather.ts` (client cache TTL)
- `app/api/markets/open/route.ts`, `app/api/markets/[id]/buy/route.ts`, `app/api/markets/[id]/claim/route.ts`
- `app/layout.tsx`, `app/page.tsx`, `app/error.tsx`, `app/not-found.tsx`, `app/loading.tsx`, `app/hedge/[step]/loading.tsx`, `app/result/[id]/loading.tsx`, `app/result/[id]/page.tsx`, `app/about/loading.tsx`, `app/about/page.tsx`
- `components/hedge-flow.tsx`, `components/result-actions.tsx`, `components/loading-blocks.tsx`, `components/scene-slot.tsx`, `components/brand-mark.tsx`
- `scripts/seed.mjs`, `tests/core.test.ts`, `package.json`, `README.md`, `DEMO.md`, `CLAUDE.md`, `HANDOFF.md`

## Commands run

None.

## Open questions

- **Browser signing** is the next step: the connected wallet should sign open, buy and claim, with the demo signer as the fallback for judges without a wallet. Until then `tx-rejected` cannot happen on the demo path.
- **`@pm-amm/sdk` pin.** Still `"latest"` with `@anchor-lang/core`; pin both from `package-lock.json` after the next install.
- **`claim_real` is unverified.** The call `client.send.claimWinnings({ market })` and the resolved flags read by `resolvedOnChain` (`resolved`, `isResolved`, `status`, `outcome`) are guesses, listed in the header of `lib/adapter-real.ts`. The demo's claim is on the seed market `alsancak-harbour-fair`, so it takes `claim_fallback` with "Seed market, settlement is simulated." "Opened by this signer" is not checked separately: `claimWinnings` pays only positions the signer holds.
- **wallet-adapter build.** `@solana/wallet-adapter-react` pulls the mobile wallet adapter. If the build fails on it twice, keep the provider and render the machine from the demo signer lifecycle alone (cut protocol).
- **One web3.js copy.** Check `npm ls @solana/web3.js` after install; the root `overrides` entry should hold it to one copy.
- **Wallet panel placement.** The wallet panel sits under the open button and inside the claim panel. With the demo signer and no wallet it shows "Connecting a wallet is optional", so the demo path has no connect screen, no faucet and no signup.

## State triad per route

| Route | Skeleton | ErrorState with retry | EmptyState with CTA |
| --- | --- | --- | --- |
| `/` | `HomeSkeleton` in `app/loading.tsx:4` | `app/error.tsx:9`, `onRetry={reset}` | `app/page.tsx:98`, no open markets, CTA `/hedge/venue` |
| `/hedge/[step]` | `HedgeSkeleton` in `app/hedge/[step]/loading.tsx:4` | `app/hedge/[step]/error.tsx:9`; in-step `components/hedge-flow.tsx:277` (place search, "Search again") and `:443` (ensemble, "Fetch the runs again") | `components/hedge-flow.tsx:285` (zero places, "Try Göreme" from the seed shortcuts), `:452` (no runs, CTA back to the venue plus one retry) |
| `/result/[id]` | `ResultSkeleton` in `app/result/[id]/loading.tsx:4` | `app/result/[id]/error.tsx:9` | unknown id: `notFound()` to `app/not-found.tsx:7`, CTA `/hedge/venue`; draft without data: `app/result/[id]/page.tsx:77` |
| `/about` | `AboutSkeleton` in `app/about/loading.tsx:4` | `app/about/error.tsx:8` | `app/about/page.tsx:104`, empty devnet read, CTA `/hedge/venue` |

## Spec check (Phase 3, by reading files)

Met:
- Real path and fallback per step, same file: listed per step in `DEMO.md` ("Real and fake after Phase 3"). Step 7: `claim_fallback` at `lib/adapter-real.ts:442`, `claim_real` at `lib/adapter-real.ts:470`, both inside `realAdapter.claim` (`:438`).
- No store driver: no `lib/store.ts`; Grep for `@vercel/kv|@upstash|pg|drizzle|prisma` imports finds none in `app/`, `components/`, `lib/`.
- Grep `writeFileSync|writeFile|mkdirSync|appendFile` over `app/`, `components/`, `lib/`: zero hits. `scripts/seed.mjs` and `scripts/demo-reset.mjs` (`rmSync`) are the only writers.
- No new env names, no new `NEXT_PUBLIC_` secret. `process.env` appears only in `lib/config.ts:8` and `lib/brand-files.ts:2` (plus a comment in `lib/solana.ts:3`).
- `lib/wallet-state.ts:5` declares the union with all eight literals; `WALLET_STATES` at `:15`. `components/wallet-status.tsx` cases: `disconnected` :79, `connecting` :97, `wrong-network` :107 with the "Switch to devnet" `Button` at :121, `idle` :127, `tx-pending` :139, `tx-confirmed` :142, `tx-rejected` :159 ("You closed the wallet prompt, so nothing was signed and nothing was charged."), `tx-failed` :171 ("The network or the program rejected it.").
- Idempotency: `withIdempotency` imported and called in `app/api/markets/open/route.ts:8,27`, `app/api/markets/[id]/buy/route.ts:6,29`, `app/api/markets/[id]/claim/route.ts:6,30`; `idempotencyKey` in `lib/schemas.ts:25,30,34`.
- Disabled by state: `components/hedge-flow.tsx:391` `disabled={!canContinue || busy !== null}`, the loss input at `:372` `disabled={busy !== null}`, `components/result-actions.tsx:109` `disabled={state !== "idle"}`. No timeouts.
- `.safeParse` first: open `OpenMarketSchema.safeParse` right after `readBody`; buy `BuySchema.safeParse`; claim `ClaimSchema.safeParse` at `app/api/markets/[id]/claim/route.ts:20`. Failures return `errorJson(fail("invalid_input", issueHint(...)))`, the `{ error, hint }` shape from `lib/errors.ts`.
- No chained fetch effects: `components/hedge-flow.tsx` has the place search effect (venue step only) and `useEnsemble` (disabled on the venue step); neither reads the other's result. Threshold and cover reuse the date step's response through the 10 minute cache in `lib/weather.ts`.
- `next/image`: `components/scene-slot.tsx` and `components/brand-mark.tsx`; Grep `<img` in `app/`, `components/`: zero hits.
- Server forecast cache: `lib/forecast-seed.ts`, key `lat.toFixed(2),lon.toFixed(2),date`, TTL 10 minutes, cap 100, logs `[core] forecast_cache hit` and `miss` (:54, :56).
- `demo:reset` in `package.json`, `scripts/demo-reset.mjs` exists, README "Resetting the demo" documents the on-chain no-op.
- Seed data keeps `/`, `/hedge/*` and `/result/alsancak-harbour-fair` non-empty: `lib/data/seed.json` is untouched (8 open, 2 settled).
- Stack claims: README names Next.js 15, React 19, Tailwind CSS 4, zod 4, `@solana/web3.js` 1.98, and the two wallet-adapter packages added here only.
- Tripwire greps over `app/`, `components/`, `lib/`: dead hexes, banned keyframes and props: zero. Hex literals: only `app/opengraph-image.tsx` (allowed) and `app/globals.css`. One `@keyframes`, `hyetra-slide-in`. One `<BrandMark` (`components/site-header.tsx:13`). Em dash, en dash and spaced double hyphen: zero in the repo outside `node_modules`. Banned words: zero in `app/`, `components/`, `lib/`, `scripts/`.

Not met or unverified:
- Build, tests, install, proof and every devnet call are unverified (runner's job). The new tests (3 idempotency and schema, 4 wallet) were checked by reading only.
- `claim_real` has never run; the SDK method and the resolved flags are assumptions.
- `tx-rejected` cannot occur on the demo path until browser signing lands (see Decisions).
- `wrong-network` will rarely render with Phantom or Solflare, since both list devnet among their chains.
- Timing goals (under 5 s to the open click, under 10 s with the open on chain) are not measured.

## Next best step (Phase 3)

1. Runner: `npm install`, `npm run build`, `npm test`, `npm run demo:reset`, then the DEMO.md walk three times with Göreme, Izmir and London in real mode.
2. Reconcile `claimWinnings` and the market account flags with the installed `@pm-amm/sdk` types, then pin the SDK.
3. Browser signing with the connected wallet (open, buy, claim), demo signer as fallback; this makes `tx-rejected` reachable.
4. Resolver script (local or GitHub Actions) so a user-opened market can settle and take the real claim path.
5. Phase 5: K6 signatures 2 and 3.

## Goal (Phase 2, history)

Phase 2 (the real pm-AMM market behind the adapter): DEMO.md step 5 becomes real. `POST /api/markets/open` recounts the ensemble on the server and opens a pm-AMM market on Solana devnet through `@pm-amm/sdk` at that share; `POST /api/markets/[id]/buy` swaps USDC for YES; `/result/draft` shows the market address, both signatures and explorer links. Signed by a server-held devnet demo signer, labelled "Devnet demo signer". The fake adapter stays the default and the permanent fallback.

## Status (Phase 2, history)

Phase 2 written, all five slices. Nothing was built, tested or run against devnet by the agent; every runtime claim below is unverified until the runner reports.

- **The mechanism that went real: open plus buy** (`lib/adapter-real.ts`, `realAdapter.openMarket` and `realAdapter.buy`), only when `ADAPTER_MODE=real` and `DEMO_SIGNER_SECRET_KEY` is set (`lib/adapter-select.ts`).
- **Still on fixtures:** `claim` (`realAdapter.claim` delegates to `fakeAdapter.claim`, result says simulated), resolve (settled state is read from `lib/data/seed.json`), and live market list decoding (`listMarkets` and `getMarket` return seed markets plus markets this server process opened, from a module scope map).
- Slice 1, config, errors, schemas, env: done. `lib/config.ts`, `lib/errors.ts`, `lib/schemas.ts`, `lib/net.ts`, `.env.example`. Also `lib/market-math.ts` (browser-safe seed price and clamps, re-exported by config).
- Slice 2, real adapter and selector: done, with the SDK shape unverified (see Decisions and Open questions).
- Slice 3, routes with edge validation: done. All five routes return `{ error, hint }` on failure; open and buy call `.safeParse` before anything else.
- Slice 4, core test: done. `tests/core.test.ts`, 19 tests, pure functions only.
- Slice 5, live contract and proof: done. `.farm-live.json`, `scripts/proof.mjs`, PROOF markers in README.

### Env names in `.farm-live.json`

- `requiredEnv`: `DEMO_SIGNER_SECRET_KEY`. Required because opening a market needs a funded signer: it pays the SOL fees, receives mUSDC from the pm-AMM faucet and provides the market liquidity. Phase 3 replaces it with wallet connect, where the organizer signs.
- `optionalEnv`: `HELIUS_RPC_URL` (server only; the public devnet endpoint is the fallback).
- The runner also sets `ADAPTER_MODE=real` on Vercel when it holds the key. It is not in `.farm-live.json` by design.
- Before the run, a human funds the signer with about 0.5 devnet SOL (https://faucet.solana.com or the Helius dashboard faucet). mUSDC is requested automatically from `FAUCET_URL` when the balance is under 500.

## Decisions (Phase 2)

- **Server recounts the ensemble.** The open body is `{ lat, lon, date, thresholdMm, lossUsdc, placeName }` (no price). `lib/forecast-seed.ts` fetches Open-Meteo through `fetchJson` and turns the count into `{ share, seedPrice }` with `ensembleShare` (`lib/market-math.ts`). The route does this before calling either adapter, so the wow path has no branch that only real mode reaches.
- **SDK behind narrow interfaces.** `@pm-amm/sdk` and `@anchor-lang/core` load with a dynamic `import()` inside `lib/adapter-real.ts` and are read through `SdkModuleLike`, `AnchorModuleLike` and `PmAmmClientLike`. Every assumed call is listed in the header comment of that file: `PmAmmClient.fromProvider(provider, programId, mint)`, `client.send.createMarket(args)`, `client.send.swap(args)`, optional `client.fetchMarket(market)` for the YES and NO mints. `types/vendor.d.ts` keeps the build green if the package ships no types. A missing method throws a typed `not_configured` error, never the old placeholder string.
- **Custom seed first, swap-pulled fallback.** `createMarket` is called with `seedPrice` and `initialPrice` at the clamped share. If that throws (other than `not_configured`), a standard market is opened and `costToMovePrice` (`lib/pmamm.ts`) sizes the first swap that pulls 50% to the forecast. The result carries `seedMode: "custom" | "swap-pulled"`.
- **Token accounts before swaps.** `ensureOutcomeAccounts` sends idempotent ATA instructions for the YES and NO mints (errors 3012 and 6007) when it can find the mints in the create result or through `fetchMarket`. If neither exposes them it logs `[core] token_accounts_skipped` and continues.
- **No persistence.** On Vercel, open and buy may land on different instances, so the buy needs only the market address and the result page reads address and signatures from its query (`market`, `openSig`, `buySig`, `seedMode`, `src`), validated as base58 before linking.
- **Error shape.** Failures are exactly `{ error, hint }` with `ErrorCode` from `lib/errors.ts`; success is `{ ok: true, data, mode, adapterNote }`. `postJson` throws `ApiCallError` with `code` and `hint`; `hedge-flow.tsx` and `result-actions.tsx` switch on `code`. Unknown errors become `upstream_error` with our own hint (`toApiError`), so provider text and stacks never reach a response.
- **Bounded network.** `fetchJson` (Open-Meteo, faucet) and `boundedFetch` (passed to the web3.js `Connection` as its `fetch`) both use `HTTP_TIMEOUT_MS` (8 s) and exactly one retry, unrolled, no loop.
- **One web3.js copy.** `package.json` `overrides` pins `@solana/web3.js` to the root range, and `next.config.ts` lists the SDK, Anchor, web3.js and spl-token in `serverExternalPackages` so the app and the SDK share one runtime module.
- **Env.** `NEXT_PUBLIC_HELIUS_RPC_URL` is gone; no client file needed it. `HELIUS_RPC_URL` is server only. `lib/config.ts` reads every env key; `ADAPTER_MODE` is read there and consumed only by `lib/adapter-select.ts`. The one other `process.env` read is the build-time `NEXT_PUBLIC_BRAND_FILES` in `lib/brand-files.ts`, untouched from Phase 1.
- **Labels.** The cover step says "Devnet demo signer" or "Sample data" from the `adapterMode` prop (`app/hedge/[step]/page.tsx` passes `adapter.mode`). The draft result line comes from `sourceLine(source, mode, adapterNote())` in `app/result/[id]/page.tsx`. Settlement and claim say "Seed data" and "Simulated".
- **Logs.** Every core step prints one `[core] <step>` line with counts, ids or milliseconds: `forecast_seed`, `signer_ready`, `faucet`, `open_start`, `open_fallback`, `token_accounts`, `price_pull`, `open_done`, `buy_done`, `claim_fixture`, and `<call>_failed` with a numeric program error code only.

## Decisions (Phase 1, kept)

- **JSON seed.** Seed markets live in `lib/data/seed.json` so the plain Node script `scripts/seed.mjs` reads exactly the data the app renders, without a TS toolchain. `lib/data/seed.ts` types it (status is narrowed to `MarketStatus`, unknown values fall back to `open`).
- **Adapter seam.** `lib/adapter.ts` defines `MarketAdapter` (`listMarkets`, `getMarket`, `openMarket`, `buy`, `claim`) plus a `mode`, and `fakeAdapter`, which reads seed data and delegates to the three mocks in `lib/pmamm.ts`. Since Phase 2, `realAdapter` lives in `lib/adapter-real.ts` and `getAdapter()` in `lib/adapter-select.ts` (re-exported from `lib/adapter.ts`). Resolution has no verb yet: settled state is read from seed (`status`, `observedMm`), which matches DEMO.md step 6.
- **Props from server.** `app/layout.tsx` passes `lastSettledId` to `SiteHeader`; `app/page.tsx` passes open markets to `RainGaugeStage`; `app/hedge/[step]/page.tsx` passes `venueShortcuts` (via `shortcutsFrom`) to `HedgeFlow`. No client component imports `lib/data.ts`. Server pages still import the pure helpers `GAP_ALERT`, `modelGap` and `shortcutsFrom` from `lib/data.ts`; those are not data reads.
- **Header split.** `components/site-header.tsx` stays a server component holding the one `BrandMark`; the nav moved to the client child `components/header-nav.tsx` for `usePathname`.
- **API ids.** `/api/markets/draft/buy` and `/api/markets/draft/claim` map the id `draft` to `null` (a market with no address yet). The claim panel posts the seed market id.
- **API error status.** Superseded in Phase 2: failures are `{ error, hint }` with the status from `statusFor()` in `lib/errors.ts` (400, 502, 503, 504; unknown id on `GET /api/markets/[id]` is 404 with `invalid_input`).

## Failed attempts (Phase 2)

None in Phase 2. No error was hit twice, because nothing could be run; the SDK integration is written against assumptions, not against a failing build.

## Files changed (Phase 2)

New:
- `lib/config.ts`, `lib/errors.ts`, `lib/schemas.ts`, `lib/net.ts`, `lib/market-math.ts`, `lib/http.ts`, `lib/forecast-seed.ts`
- `lib/adapter-real.ts`, `lib/adapter-select.ts`, `types/vendor.d.ts`
- `tests/core.test.ts`, `scripts/proof.mjs`, `.farm-live.json`, `.farm-commits.json`

Edited:
- `lib/adapter.ts` (interface, `fakeAdapter`, re-export of `getAdapter` and `adapterNote`; `notYet` and the old `realAdapter` removed)
- `lib/types.ts` (`ResultSource`, `SeedMode`, `OpenMarketRequest`, `ForecastSeed`; `OpenMarketInput` now carries `seed`; results carry `source`, `explorerUrl`, `marketExplorerUrl`, `seedMode`; `ApiSuccess` and `ApiResponse`)
- `lib/api.ts` (`ok` with `adapterNote`, `ApiCallError`, `postJson` surfaces `error` and `hint`; the old `fail` moved to `lib/errors.ts`)
- `lib/pmamm.ts` (mocks return the new result shape with `source: "sample"`; new `costToMovePrice`; quote math untouched)
- `lib/solana.ts` (config instead of env, bounded fetch, `explorerTxUrl`), `lib/weather.ts` (pure `ensembleTotals` parser shared with the server)
- `app/api/markets/route.ts`, `app/api/markets/[id]/route.ts`, `app/api/markets/open/route.ts`, `app/api/markets/[id]/buy/route.ts`, `app/api/markets/[id]/claim/route.ts`
- `app/hedge/[step]/page.tsx` (passes `adapterMode`), `app/result/[id]/page.tsx` (source line, market and signature links, seed data labels)
- `components/hedge-flow.tsx`, `components/result-actions.tsx`
- `package.json`, `next.config.ts`, `.env.example`, `README.md`, `DEMO.md`, `CLAUDE.md`, `HANDOFF.md`

## Commands run (Phase 2)

None that touch the project: no npm, no build, no tests, no git. One accidental no-op `echo skip` went through the shell tool during the handoff edit; it read and wrote nothing.

## Open questions (Phase 2)

- **Unverified by the agent (runner's job):** `npm install`, `npm run build`, `npm test`, `npm run proof`, and any devnet transaction. The 19 tests in `tests/core.test.ts` were checked by reading only.
- **SDK version to pin.** `@pm-amm/sdk` and `@anchor-lang/core` are `"latest"` in `package.json` because no version could be verified. Pin the SDK version after the first install (read it from `package-lock.json`).
- **SDK shape.** The method names and argument keys in `lib/adapter-real.ts` (header comment, `sdkCall`, `swap`, `openMarket`) are assumptions from the kit description. If `npm run proof` or the first devnet click logs `[core] createMarket_failed` or a `not_configured` hint naming a missing method, reconcile that block with the installed types. Specific guesses: `createMarket` args `{ question, expiry, expiryTs, liquidity, seedPrice, initialPrice }`; `swap` args `{ market, side, direction, amountIn, minAmountOut }`; `fetchMarket(market)` returning `{ yesMint, noMint }`.
- **Faucet body.** `ensureFunds` POSTs `{ wallet: <signer address> }` to `FAUCET_URL`. The request shape of the pm-AMM faucet was not verified.
- **Slippage.** The YES buy sends `minAmountOut: 0`. A bound needs the on-chain price, which needs account decoding (later phase).
- **`ADAPTER_MODE` appears in two files:** read from env in `lib/config.ts` (the only env reader, by rule) and consumed only in `lib/adapter-select.ts`.
- **Schema of `RainMarket`:** unchanged. No new routes. `OpenMarketInput` changed shape (it is not `RainMarket`); the browser no longer sends a price.
- **Opened markets on `/result/<address>`** only resolve on the server instance that opened them (module scope map). The demo path uses `/result/draft?...` with the address in the query, which works on any instance.
- **Fake mode still calls Open-Meteo** on open (the server recount). If Open-Meteo is down, the fake open fails with `upstream_timeout` or `upstream_error` too.
- **Nav item "Open markets"** (`components/header-nav.tsx`) links `/#markets`, an anchor on `/`. Kept from Phase 1.
- **Claim balance** still starts at a fixed 112.40 USDC (`app/result/[id]/page.tsx`, `startBalance={112.4}`) and is labelled simulated.
- **Theme tokens** added in Phase 1 are still unused by components.

## Spec check (Phase 2, by reading files)

Met:
- Same interface: `lib/adapter-real.ts` line `export const realAdapter: MarketAdapter` implements all five methods; `lib/adapter-select.ts` `getAdapter()` defaults to `fakeAdapter`.
- `adapter-real` is imported only in `lib/adapter-select.ts` (Grep over `app/`, `components/`, `lib/`).
- `process.env` is read only in `lib/config.ts` (plus the Phase 1 `lib/brand-files.ts` build-time public name).
- No `"use client"` file imports `lib/config.ts`, `lib/net.ts` or `lib/adapter-real.ts` (Grep of the six client files' imports).
- Open and buy routes call `OpenMarketSchema.safeParse` and `BuySchema.safeParse` right after reading the body, before `getAdapter()`.
- `.farm-live.json` names only `DEMO_SIGNER_SECRET_KEY` and `HELIUS_RPC_URL`, both read in `lib/config.ts` and documented in `.env.example`.
- PROOF markers: README has BEGIN and END pairs for `ensemble`, `devnet`, `market`. `scripts/proof.mjs` writes "Not run in this build: DEMO_SIGNER_SECRET_KEY is not configured." when the key is missing and ends with `process.exit(0)`.
- Tripwire greps (dead hexes, banned keyframes, `backdrop-blur`, stagger vars) over `app/`, `components/`, `lib/`: zero hits. The only keyframe is `hyetra-slide-in`; the header holds one `BrandMark`.
- Placeholder grep over README.md, SUBMISSION.md (absent) and docs/ (absent): zero hits.

Not met or partly met:
- Real open and buy are unproven: no devnet transaction has been sent by this code.
- `realAdapter.listMarkets` does not decode chain accounts (out of scope; seed plus process map).
- Wallet connect, tx lifecycle UX and per-step loading are Phase 3, as the spec says.

## Next best step (Phase 2, history)

1. Runner: `npm install`, `npm run build`; fix any `@pm-amm/sdk` mismatch in `lib/adapter-real.ts` only. Then `npm test` and, with the funded signer, `npm run proof`.
2. Pin `@pm-amm/sdk` and `@anchor-lang/core` to the installed versions, then replace the narrow interfaces with the SDK's own types and delete `types/vendor.d.ts`.
3. Phase 3 owns wallet connect (Phantom, Solflare, single `@solana/web3.js` copy) and the tx lifecycle UX; the demo signer then becomes the fallback for judges without a wallet.
4. Later: resolver script, live market list decoding, real claim.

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
- `lib/adapter.ts`: `MarketAdapter`, `fakeAdapter`, re-export of `getAdapter()`. `lib/adapter-select.ts`: mode choice. `lib/adapter-real.ts`: pm-AMM open and buy on devnet (server only).
- `lib/api.ts`: `ok`, `fail` envelope builders and the client `postJson`.
- `app/api/markets/*`: route handlers returning `ApiResponse` from `getAdapter()`.
- `scripts/seed.mjs`: validates the seed and writes `fixtures/seed-state.json` deterministically.
- `lib/flow.ts`: step list, URL state parse and serialize, `DEFAULT_L0 = 160`.
- `lib/weather.ts`: **real** Open-Meteo calls: `searchPlaces`, `fetchEnsembleDay` (51 member ECMWF IFS 0.25, hourly precipitation summed per local day), `fetchObservedPrecip`, `gridCellKm`.
- `lib/pmamm.ts`: **real** pm-AMM math (Gaussian invariant, `poolAtPrice`, `quoteBuyYes`, `costToCover`, `effectiveLiquidity` = L0·sqrt(days)). **Mocked actions:** `openForecastSeededMarket`, `buyYes`, `claimWinnings`, now called only by `fakeAdapter`.
- `lib/solana.ts`: **real** web3.js reads through Helius when `HELIUS_RPC_URL` is set (server only), public devnet otherwise.
- `components/rain-gauge-stage.tsx` + `components/rain-gauge-canvas.tsx`: the K6 3D object (markets come in as props).
- `components/hedge-flow.tsx`: progress nav, the four step inputs, ensemble member bars, quote panel; open and buy via `fetch`.
- `components/result-actions.tsx`: `ShareResult` and `ClaimPanel` (claim via `fetch`).
- `components/site-header.tsx` + `components/header-nav.tsx`: sticky solid header with a LINE border; active nav item.
- `components/loading-blocks.tsx`: flat SURFACE blocks for the `loading.tsx` files.
- `components/ui/*`: button, card, badge and input restyled for D2.
- `contracts/`: Anchor settlement registry (`register_market`, `record_observation`).
- Brand: `public/logo.svg`, `app/icon.svg`, `app/opengraph-image.tsx`, `public/illustrations/scene-1..3.svg`.

**Added in Phase 2 as `"latest"`:** `@pm-amm/sdk`, `@anchor-lang/core`. Pin after the first install.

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
