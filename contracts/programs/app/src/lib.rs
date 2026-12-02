// Hyetra settlement registry.
//
// The pm-AMM program (by PREDICT) holds the money: pool, swaps, resolveMarket and
// claimWinnings. This small program keeps the weather side public and on chain:
// which grid cell, date and threshold a pm-AMM market refers to, the ensemble
// probability it was seeded with, and the observed rainfall it settled on, plus a
// hash of the raw Open-Meteo response the resolver read.
use anchor_lang::prelude::*;

// PLACEHOLDER (System Program id): `anchor keys sync` rewrites this line and
// Anchor.toml with the real program key before the first build. Do not hand-edit.
declare_id!("11111111111111111111111111111111");

#[program]
pub mod app {
    use super::*;

    /// Links a pm-AMM market to its venue cell, date and threshold.
    pub fn register_market(
        ctx: Context<RegisterMarket>,
        lat_e4: i32,
        lon_e4: i32,
        date_yyyymmdd: u32,
        threshold_tenths_mm: u16,
        seed_bps: u16,
    ) -> Result<()> {
        require!(seed_bps <= 10_000, HyetraError::BadProbability);
        require!(threshold_tenths_mm > 0, HyetraError::BadThreshold);
        let r = &mut ctx.accounts.record;
        r.authority = ctx.accounts.authority.key();
        r.market = ctx.accounts.pm_amm_market.key();
        r.lat_e4 = lat_e4;
        r.lon_e4 = lon_e4;
        r.date_yyyymmdd = date_yyyymmdd;
        r.threshold_tenths_mm = threshold_tenths_mm;
        r.seed_bps = seed_bps;
        r.observed_tenths_mm = 0;
        r.settled = false;
        r.rained = false;
        r.source_hash = [0u8; 32];
        r.bump = ctx.bumps.record;
        Ok(())
    }

    /// Writes the observed daily total. Only the registering authority, only once.
    pub fn record_observation(
        ctx: Context<RecordObservation>,
        observed_tenths_mm: u16,
        source_hash: [u8; 32],
    ) -> Result<()> {
        let r = &mut ctx.accounts.record;
        require!(!r.settled, HyetraError::AlreadySettled);
        r.observed_tenths_mm = observed_tenths_mm;
        r.rained = observed_tenths_mm > r.threshold_tenths_mm;
        r.source_hash = source_hash;
        r.settled = true;
        Ok(())
    }
}

// PDA seeds: ["venue-market", pm_amm_market]
#[derive(Accounts)]
pub struct RegisterMarket<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + VenueMarket::SIZE,
        seeds = [b"venue-market", pm_amm_market.key().as_ref()],
        bump
    )]
    pub record: Account<'info, VenueMarket>,
    /// CHECK: only its address is stored; the pm-AMM program owns and validates it.
    pub pm_amm_market: UncheckedAccount<'info>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

// PDA seeds: ["venue-market", record.market]; signer must be the stored authority.
#[derive(Accounts)]
pub struct RecordObservation<'info> {
    #[account(
        mut,
        seeds = [b"venue-market", record.market.as_ref()],
        bump = record.bump,
        has_one = authority
    )]
    pub record: Account<'info, VenueMarket>,
    pub authority: Signer<'info>,
}

#[account]
pub struct VenueMarket {
    pub authority: Pubkey,
    pub market: Pubkey,
    pub lat_e4: i32,
    pub lon_e4: i32,
    pub date_yyyymmdd: u32,
    pub threshold_tenths_mm: u16,
    pub seed_bps: u16,
    pub observed_tenths_mm: u16,
    pub settled: bool,
    pub rained: bool,
    pub source_hash: [u8; 32],
    pub bump: u8,
}

impl VenueMarket {
    pub const SIZE: usize = 32 + 32 + 4 + 4 + 4 + 2 + 2 + 2 + 1 + 1 + 32 + 1;
}

#[error_code]
pub enum HyetraError {
    #[msg("Seed probability must be between 0 and 10000 basis points")]
    BadProbability,
    #[msg("Threshold must be above zero")]
    BadThreshold,
    #[msg("This market already has an observation")]
    AlreadySettled,
}
