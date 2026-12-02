# Security

Hyetra is a hackathon build that runs on Solana devnet only. This page says what it touches on chain and what it asks of your wallet.

## 1. Addresses and chain

- Chain: Solana devnet.
- pm-AMM program (by PREDICT): `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` (the kit id, `KIT_PMAMM_PROGRAM_ID` in `lib/config.ts`; `NEXT_PUBLIC_PMAMM_PROGRAM_ID` can override it).
- Hyetra settlement registry (`contracts/`): not deployed yet. Its id will be whatever `anchor keys sync` generates; the app reads it from `NEXT_PUBLIC_PROGRAM_ID` and shows it on `/about#security`, linked from the footer of every page. Update this line after the deploy.
- mUSDC test mint used by the pm-AMM devnet deployment: `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`.

## 2. Wallet permissions

- Connect only: Hyetra reads your wallet's public key and shows it as the organizer. Connecting is optional and happens only after you click a "Connect" button; the provider runs with `autoConnect={false}`.
- The app never requests a signature, a message signature or an approval from your wallet.
- Devnet transactions (market open, YES buy, claim) are signed on the server by a demo signer that holds devnet SOL and devnet mUSDC only. Its secret key lives in a server environment variable and never reaches the browser.

## 3. Approvals

None. Hyetra sends no token approval and no delegate instruction. The spender list is empty.

## 4. Source

https://github.com/mericcintosun/hyetra

## Honest notes

- pm-AMM resolution is trust based: a central authority sets the outcome, there is no oracle. In this build the outcome shown is seed data and no resolve transaction is sent.
- Mainnet use would spend real USDC. Nothing in this build points at mainnet.
- A new domain can trigger a wallet scanner warning in Phantom or other wallets. Code cannot remove that; it fades as the domain builds a history.

## Reporting

Open an issue on the repository above. Do not post secret keys or private data in it.
