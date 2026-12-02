# Hyetra settlement registry (Anchor)

The money side of every Hyetra market lives in the pm-AMM program by PREDICT. This
small program records the weather side next to it, so anyone can check what a market
was about and what it settled on:

- `register_market(lat_e4, lon_e4, date_yyyymmdd, threshold_tenths_mm, seed_bps)`
  creates a PDA at `["venue-market", pm_amm_market, authority]` with the grid cell, the
  event date, the threshold and the ensemble probability the market was seeded with.
  Open to any signer by design; the authority key in the seeds means a stranger's
  record never takes the resolver's address. Readers derive the PDA with the resolver
  key they trust. Emits `MarketRegistered`.
- `record_observation(observed_tenths_mm, source_hash)` writes the observed daily
  rainfall and a SHA-256 of the raw Open-Meteo response. Authority only (`has_one`
  plus the seeds), once (`AlreadySettled`). Emits `ObservationRecorded` with the slot.

Unit tests for the pure checks: `cargo test` inside `programs/app`.

## Build and deploy (devnet)

```bash
anchor keys sync      # first run: generates target/deploy/app-keypair.json and
                      # rewrites the placeholder program id in src/lib.rs and Anchor.toml
anchor build
anchor deploy --provider.cluster devnet
```

DEVNET ONLY. The farm app's contract-deploy step runs `anchor keys sync` before
the build, writes the program id back into `.env.local` as `NEXT_PUBLIC_PROGRAM_ID`,
and saves the explorer link.

Notes:

- `declare_id!` in `programs/app/src/lib.rs` and `[programs.devnet]` in `Anchor.toml`
  hold the System Program id as a placeholder. Do not hand-edit them; `anchor keys sync`
  replaces both with the real key.
- The crate keeps the name `app` so the deploy tooling finds `target/deploy/app.so`.
- `anchor-lang` stays on the 0.30 line to match the installed `anchor-cli 0.30.x`.
