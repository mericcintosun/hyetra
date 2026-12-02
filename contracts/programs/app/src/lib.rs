// Hyetra settlement registry.
//
// The pm-AMM program (by PREDICT) holds the money: pool, swaps, resolveMarket and
// claimWinnings. This small program keeps the weather side public and on chain:
// which grid cell, date and threshold a pm-AMM market refers to, the ensemble
// probability it was seeded with, and the observed rainfall it settled on, plus a
// hash of the raw Open-Meteo response the resolver read.
//
// Money: none. No token CPI, no lamport transfer out of any account. The only
// lamports that move are the rent for one fixed-size VenueMarket account, paid by
// the signer who registers it (Anchor `init`, bounded by VenueMarket::SIZE).
use anchor_lang::prelude::*;

// PLACEHOLDER (System Program id): `anchor keys sync` rewrites this line and
// Anchor.toml with the real program key before the first build. Do not hand-edit.
declare_id!("11111111111111111111111111111111");

/// Latitude and longitude bounds in 1e-4 degrees.
pub const LAT_E4_MAX: i32 = 900_000;
pub const LON_E4_MAX: i32 = 1_800_000;

#[program]
pub mod app {
    use super::*;

    /// Links a pm-AMM market to its venue cell, date and threshold.
    ///
    /// Open by design: any signer may register a record, and that signer becomes its
    /// `authority`. The record PDA is seeded with the authority key as well as the
    /// market, so a stranger's record can never take the address of the real
    /// resolver's record: readers derive ["venue-market", market, resolver] with the
    /// resolver key they trust and ignore every other record.
    /// State change: creates one VenueMarket account (rent paid by `authority`).
    pub fn register_market(
        ctx: Context<RegisterMarket>,
        lat_e4: i32,
        lon_e4: i32,
        date_yyyymmdd: u32,
        threshold_tenths_mm: u16,
        seed_bps: u16,
    ) -> Result<()> {
        check_registration(lat_e4, lon_e4, date_yyyymmdd, threshold_tenths_mm, seed_bps)?;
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
        emit!(MarketRegistered {
            record: r.key(),
            market: r.market,
            authority: r.authority,
            date_yyyymmdd,
            threshold_tenths_mm,
            seed_bps,
        });
        Ok(())
    }

    /// Writes the observed daily total. Only the registering authority (`has_one`
    /// plus the authority key in the PDA seeds), and only once (`check_not_settled`).
    /// State change: sets observed_tenths_mm, rained, source_hash and settled on the
    /// record, then emits ObservationRecorded with the slot.
    pub fn record_observation(
        ctx: Context<RecordObservation>,
        observed_tenths_mm: u16,
        source_hash: [u8; 32],
    ) -> Result<()> {
        let r = &mut ctx.accounts.record;
        check_not_settled(r.settled)?;
        r.observed_tenths_mm = observed_tenths_mm;
        r.rained = rained(observed_tenths_mm, r.threshold_tenths_mm);
        r.source_hash = source_hash;
        r.settled = true;
        emit!(ObservationRecorded {
            record: r.key(),
            market: r.market,
            observed_tenths_mm,
            rained: r.rained,
            source_hash,
            slot: Clock::get()?.slot,
        });
        Ok(())
    }
}

/// Pure input check for register_market.
pub fn check_registration(
    lat_e4: i32,
    lon_e4: i32,
    date_yyyymmdd: u32,
    threshold_tenths_mm: u16,
    seed_bps: u16,
) -> Result<()> {
    require!(seed_bps <= 10_000, HyetraError::BadProbability);
    require!(threshold_tenths_mm > 0, HyetraError::BadThreshold);
    require!(
        (-LAT_E4_MAX..=LAT_E4_MAX).contains(&lat_e4) && (-LON_E4_MAX..=LON_E4_MAX).contains(&lon_e4),
        HyetraError::BadCoordinates
    );
    let month = (date_yyyymmdd / 100) % 100;
    let day = date_yyyymmdd % 100;
    require!(
        (20_000_101..=29_991_231).contains(&date_yyyymmdd) && (1..=12).contains(&month) && (1..=31).contains(&day),
        HyetraError::BadDate
    );
    Ok(())
}

/// Pure replay guard for record_observation: a settled record cannot be written again.
pub fn check_not_settled(settled: bool) -> Result<()> {
    require!(!settled, HyetraError::AlreadySettled);
    Ok(())
}

/// Pure outcome rule: YES when the observed total is strictly above the line.
pub fn rained(observed_tenths_mm: u16, threshold_tenths_mm: u16) -> bool {
    observed_tenths_mm > threshold_tenths_mm
}

// PDA seeds: ["venue-market", pm_amm_market, authority]
#[derive(Accounts)]
pub struct RegisterMarket<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + VenueMarket::SIZE,
        seeds = [b"venue-market", pm_amm_market.key().as_ref(), authority.key().as_ref()],
        bump
    )]
    pub record: Account<'info, VenueMarket>,
    /// CHECK: only its address is stored; the pm-AMM program owns and validates it.
    pub pm_amm_market: UncheckedAccount<'info>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

// PDA seeds: ["venue-market", record.market, authority]; signer must be the stored authority.
#[derive(Accounts)]
pub struct RecordObservation<'info> {
    #[account(
        mut,
        seeds = [b"venue-market", record.market.as_ref(), authority.key().as_ref()],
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

#[event]
pub struct MarketRegistered {
    pub record: Pubkey,
    pub market: Pubkey,
    pub authority: Pubkey,
    pub date_yyyymmdd: u32,
    pub threshold_tenths_mm: u16,
    pub seed_bps: u16,
}

#[event]
pub struct ObservationRecorded {
    pub record: Pubkey,
    pub market: Pubkey,
    pub observed_tenths_mm: u16,
    pub rained: bool,
    pub source_hash: [u8; 32],
    pub slot: u64,
}

#[error_code]
pub enum HyetraError {
    #[msg("Seed probability must be between 0 and 10000 basis points")]
    BadProbability,
    #[msg("Threshold must be above zero")]
    BadThreshold,
    #[msg("This market already has an observation")]
    AlreadySettled,
    #[msg("Latitude or longitude is out of range")]
    BadCoordinates,
    #[msg("Date must be a YYYYMMDD day")]
    BadDate,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn check_not_settled_blocks_a_second_observation() {
        assert!(check_not_settled(false).is_ok());
        assert!(check_not_settled(true).is_err());
    }

    #[test]
    fn check_registration_rejects_bad_coordinates() {
        assert!(check_registration(386_430, 348_290, 20_261_213, 50, 3_725).is_ok());
        assert!(check_registration(900_001, 0, 20_261_213, 50, 3_725).is_err());
        assert!(check_registration(0, -1_800_001, 20_261_213, 50, 3_725).is_err());
    }

    #[test]
    fn check_registration_rejects_bad_date() {
        assert!(check_registration(0, 0, 20_261_301, 50, 5_000).is_err());
        assert!(check_registration(0, 0, 20_261_200, 50, 5_000).is_err());
        assert!(check_registration(0, 0, 1_213, 50, 5_000).is_err());
    }

    #[test]
    fn check_registration_keeps_probability_and_threshold_rules() {
        assert!(check_registration(0, 0, 20_261_213, 50, 10_001).is_err());
        assert!(check_registration(0, 0, 20_261_213, 0, 5_000).is_err());
    }

    #[test]
    fn rained_is_strictly_above_the_line() {
        assert!(!rained(50, 50));
        assert!(rained(51, 50));
        assert!(rained(182, 50));
        assert!(!rained(14, 50));
    }

    #[test]
    fn authority_seed_gives_each_signer_its_own_record() {
        let market = Pubkey::new_unique();
        let resolver = Pubkey::new_unique();
        let stranger = Pubkey::new_unique();
        let (a, _) = Pubkey::find_program_address(&[b"venue-market", market.as_ref(), resolver.as_ref()], &crate::ID);
        let (b, _) = Pubkey::find_program_address(&[b"venue-market", market.as_ref(), stranger.as_ref()], &crate::ID);
        assert_ne!(a, b);
    }
}
