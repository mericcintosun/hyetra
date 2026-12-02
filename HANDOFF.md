# HANDOFF: Hyetra

You are picking up a running Next.js 15 app. Read `IDENTITY.md`, then this file, then `CLAUDE.md` and `DEMO.md`. Keep `npm run build` green after every change.

## Goal

Phase 3 (demo path end to end with real data): every DEMO.md step 1 to 7 has a real adapter path and a fallback branch in the same file. Claim (step 7) is real for a resolved on-chain market address and labelled simulated otherwise. Every demo route has a Skeleton, an ErrorState with retry and an EmptyState with a call to action. Open, buy and claim are idempotent and their buttons are disabled by pending state. A wallet state machine shows the transaction lifecycle.

## Status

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

## Next best step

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
