# Submission text (paste-ready)

Fields follow the Submit Project form as far as it is known. Field limits were not verified from here: check each counter on the live form before pasting. Person-only fields (team, contact email) and media fields are filled by the builder on the form itself.

## Project name

Hyetra

## One-liner

Rain hedges for outdoor events: the forecast sets the price, observed rainfall pays out.

(Under 100 characters.)

## Description

Hyetra gives open-air event organizers a rain hedge for one venue on one date. Nobody sells cover for a single garden wedding or street market a week out, so the organizer usually carries the risk alone.

How it works: the organizer picks a venue, a day and a rain line (for example more than 5 mm). Hyetra pulls the 51 ECMWF ensemble runs for that grid cell from Open-Meteo, counts how many go over the line, and opens a binary pm-AMM market on Solana devnet at that share (19 of 51 runs opens at 37%). The pm-AMM quote shows what 400 USDC of cover costs before the click. A market board puts every open market's price next to a fresh recount of the runs.

What is new: a market per venue per day, priced by the public forecast instead of a broker, on an AMM whose liquidity shrinks as the day approaches, which is how a fixed-date forecast behaves.

What the demo shows, honestly: the venue search, the ensemble count, the quote math, the observed rainfall read and the board recount are real. The market open and the YES buy run on Solana devnet through the pm-AMM SDK when the deployment holds a funded demo signer; otherwise the page says "Sample data". Settlement outcomes are seed data and the claim on the seed market is labelled "Simulated". Resolution is trust based and keyed to the market authority; there is no oracle and the resolver script is not built yet. Wallets connect only and are never asked to sign.

Built during the hackathon: everything in the repository, including the forecast pricing, the pm-AMM open and buy path, the Helius priority fee on each buy, the market board, the 3D rain gauge and an Anchor registry program (written, not deployed).

Open source used: pm-AMM SDK by PREDICT, Anchor, Open-Meteo APIs, three.js with React Three Fiber and drei, Next.js, React, Tailwind CSS, @solana/web3.js, zod.

Measured traction (written by `npm run proof`):

<!-- PROOF:BEGIN traction -->
Not run in this build: no on-chain traction counter exists yet (markets opened by the demo signer are not indexed, and live pm-AMM account decoding is not built).
<!-- PROOF:END traction -->

## Links

- Repository: https://github.com/mericcintosun/hyetra
- Live demo: https://hyetra.vercel.app

## Tracks and bounties

- 1st Place
- Best use of the pm-AMM by PREDICT Spark
- Free Helius RPC for All Hackathon Participants

## Bounty opt-ins (carried from DELIVERY.md)

- pm-AMM: tick the bounty on the Submit Project form (the 'Submit your project to this bounty' control; confirm the exact label on the live form). Code: `lib/adapter-real.ts`, DEMO step 5.
- Helius: tick the Helius bounty and write the Helius account email in 'How can judges reach you?'. Code: `lib/helius.ts`, DEMO step 5.
