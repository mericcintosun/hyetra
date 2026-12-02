# CLAUDE.md: working on Hyetra

Read `IDENTITY.md` first (it overrides taste), then `HANDOFF.md`, then `DEMO.md`.

## Commands

```bash
npm run dev     # http://localhost:3000
npm run build   # must stay green after every change
npm run seed    # validates lib/data/seed.json, writes fixtures/seed-state.json (deterministic)
npm test        # tsx --test tests/*.test.ts (pure functions, no network)
npm run proof   # live ensemble, devnet and market proofs into README PROOF blocks, exits 0
npm run demo:reset  # deletes fixtures/seed-state.json and re-runs the seed (on-chain reset is a no-op)
```

## Architecture in one breath

Pages and API routes read markets and run actions through `getAdapter()` in `lib/adapter.ts`. Server pages pass data to client components as props. Client components call actions through `fetch("/api/markets/...")` (helper `postJson` in `lib/api.ts`), never by importing the mocks. Shared types live in `lib/types.ts` only. Seed records live in `lib/data/seed.json`.

## Pitfalls

- Keep a single copy of `@solana/web3.js` in the tree. Wallet adapter packages pull their own; check `npm ls @solana/web3.js` after adding one.
- The three.js Canvas loads only through `next/dynamic` with `ssr: false`, inside a client component, inside an error boundary with the SVG fallback.
- `ADAPTER_MODE` defaults to fake. `real` without `DEMO_SIGNER_SECRET_KEY` also stays fake. Only `lib/adapter-select.ts` imports `lib/adapter-real.ts`.
- `lib/config.ts` is the only `process.env` reader (plus the build-time `NEXT_PUBLIC_BRAND_FILES` in `lib/brand-files.ts`). Never import it, `lib/net.ts` or `lib/adapter-real.ts` from a `"use client"` file.
- No resolver key on Vercel, ever. The resolver runs locally or in GitHub Actions.
- `@pm-amm/sdk` is server only and read through the narrow interfaces at the top of `lib/adapter-real.ts`. Browser code may import only `@pm-amm/sdk/math`.
- API failures are `{ error, hint }` with an `ErrorCode` from `lib/errors.ts`; the UI switches on `error`.

## Never touch

- `contracts/` unless the task asks for it.
- `public/`.
- `IDENTITY.md` above its `## Amendments` heading.

## Vercel guardrails

- No request-time `fs` writes. `scripts/seed.mjs` writes files, but it is a local script, not request-time code.
- Every `useSearchParams` caller sits under a `Suspense` boundary.
- No Node-only APIs in edge runtime code.
- No custom server, no `output: export`.
- Every `process.env` key used in code has a line in `.env.example`.

## Writing rules

English, human tone, concrete numbers. No em dash, no en dash, no double hyphen used as a dash: use a comma, period, colon or parentheses. Banned words: seamless, seamlessly, leverage, empower, revolutionize, streamline, game-changer, cutting-edge, delve, robust, unlock, elevate, harness, effortless, "in today's world", "it's not just X, it's Y". Only claim stack versions that `package.json` holds (Next 15, React 19, Tailwind 4, three 0.187, web3.js 1.x). Simulated actions are labeled as simulated until they are real.

when compacting preserve the list of modified files and test commands
