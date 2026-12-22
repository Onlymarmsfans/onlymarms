use anchor_lang::prelude::*;

pub const MAX_NAME_LEN: usize = 64;
pub const MAX_TAGLINE_LEN: usize = 120;
pub const MAX_BIO_LEN: usize = 320;
pub const MAX_URL_LEN: usize = 160;
pub const MAX_HANDLE_LEN: usize = 32;
pub const MAX_MIME_LEN: usize = 32;
pub const MAX_TEASER_LEN: usize = 96;
pub const MAX_CAPTION_LEN: usize = 280;
pub const MAX_MESSAGE_LEN: usize = 140;

/// 100 KB max on-chain media asset (keeps rent bounded & encourages crisp WebP/SVG)
pub const MAX_MEDIA_BYTES: u32 = 102_400;

pub const TOKEN_KIND_SOL: u8 = 0;
pub const TOKEN_KIND_USDC: u8 = 1;
pub const TOKEN_KIND_ONLYMARMS: u8 = 2;

pub const TARGET_KIND_NGO: u8 = 0;
pub const TARGET_KIND_POST: u8 = 1;

pub const DIRECTION_VOUCH: u8 = 0;
pub const DIRECTION_FLAG: u8 = 1;

#[account]
pub struct PlatformConfig {
    pub onlymarms_mint: Pubkey,
    pub usdc_mint: Pubkey,
    pub min_vouch_stake: u64,
    pub cooldown_secs: i64,
    pub ngo_count: u64,
    pub total_donations_count: u64,
    pub bump: u8,
}

impl PlatformConfig {
    pub const SPACE: usize = 8 + 32 + 32 + 8 + 8 + 8 + 8 + 1;
}

#[account]
pub struct NgoProfile {
    pub ngo_id: u64,
    pub authority: Pubkey,
    pub payout_wallet: Pubkey,
    pub name: String,
    pub tagline: String,
    pub bio: String,
    pub website_url: String,
    pub x_handle: String,
    pub proof_url: String,
    pub avatar_media: Pubkey,
    pub vouch_stake: u64,
    pub flag_stake: u64,
    pub total_sol_lamports: u64,
    pub total_usdc_units: u64,
    pub total_onlymarms_units: u64,
    pub post_count: u64,
    pub donation_count: u64,
    pub is_genesis: bool,
    pub created_at: i64,
    pub bump: u8,
}

impl NgoProfile {
    pub const SPACE: usize = 8
        + 8
        + 32
        + 32
        + (4 + MAX_NAME_LEN)
        + (4 + MAX_TAGLINE_LEN)
        + (4 + MAX_BIO_LEN)
        + (4 + MAX_URL_LEN)
        + (4 + MAX_HANDLE_LEN)
        + (4 + MAX_URL_LEN)
        + 32
        + 8
        + 8
        + 8
        + 8
        + 8
        + 8
        + 8
        + 1
        + 8
        + 1;
}

#[account]
pub struct MediaAccount {
    pub uploader: Pubkey,
    pub media_id: u64,
    pub mime_type: String,
    pub total_size: u32,
    pub bytes_written: u32,
    pub finalized: bool,
    pub bump: u8,
    pub data: Vec<u8>,
}

impl MediaAccount {
    pub const HEADER_SPACE: usize = 8 + 32 + 8 + (4 + MAX_MIME_LEN) + 4 + 4 + 1 + 1 + 4;

    pub fn space_for_len(data_len: usize) -> usize {
        Self::HEADER_SPACE + data_len
    }
}

#[account]
pub struct PostAccount {
    pub ngo_id: u64,
    pub post_index: u64,
    pub media_pubkey: Pubkey,
    pub teaser_title: String,
    pub caption: String,
    pub unlock_goal_lamports: u64,
    pub raised_lamports: u64,
    pub raised_usdc_units: u64,
    pub raised_onlymarms_units: u64,
    pub flag_stake: u64,
    pub created_at: i64,
    pub bump: u8,
}

impl PostAccount {
    pub const SPACE: usize = 8
        + 8
        + 8
        + 32
        + (4 + MAX_TEASER_LEN)
        + (4 + MAX_CAPTION_LEN)
        + 8
        + 8
        + 8
        + 8
        + 8
        + 8
        + 1;
}

#[account]
pub struct DonationReceipt {
    pub donor: Pubkey,
    pub ngo_id: u64,
    pub donation_index: u64,
    pub has_post: bool,
    pub post_index: u64,
    pub token_kind: u8,
    pub amount: u64,
    pub message: String,
    pub timestamp: i64,
    pub bump: u8,
}

impl DonationReceipt {
    pub const SPACE: usize = 8
        + 32
        + 8
        + 8
        + 1
        + 8
        + 1
        + 8
        + (4 + MAX_MESSAGE_LEN)
        + 8
        + 1;
}

#[account]
pub struct ModerationStake {
    pub staker: Pubkey,
    pub target_kind: u8,
    pub target_pubkey: Pubkey,
    pub direction: u8,
    pub amount: u64,
    pub unlock_at: i64,
    pub bump: u8,
}

impl ModerationStake {
    pub const SPACE: usize = 8 + 32 + 1 + 32 + 1 + 8 + 8 + 1;
}
