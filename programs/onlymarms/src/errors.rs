use anchor_lang::prelude::*;

#[error_code]
pub enum OnlyMarmsError {
    #[msg("String field exceeds maximum allowed length")]
    StringTooLong,
    #[msg("String field cannot be empty")]
    EmptyField,
    #[msg("Media size must be between 1 byte and 100 KB")]
    InvalidMediaSize,
    #[msg("Media chunk is empty or exceeds declared total size")]
    InvalidMediaChunk,
    #[msg("Media account is already finalized")]
    MediaAlreadyFinalized,
    #[msg("Media account must be finalized before attaching to a post or NGO")]
    MediaNotFinalized,
    #[msg("Media upload is incomplete; bytes_written does not match total_size")]
    MediaIncomplete,
    #[msg("Only the NGO authority can perform this action")]
    UnauthorizedNgoAuthority,
    #[msg("Only the media uploader can modify or close this media account")]
    UnauthorizedUploader,
    #[msg("Donation amount must be greater than zero")]
    ZeroAmount,
    #[msg("Unsupported SPL token mint; only USDC or $ONLYMARMS are accepted")]
    UnsupportedMint,
    #[msg("Recipient token account must belong to the NGO payout wallet")]
    InvalidRecipientWallet,
    #[msg("Invalid moderation direction (must be 0 = Vouch or 1 = Flag)")]
    InvalidModerationDirection,
    #[msg("Posts only support Flag (direction = 1) moderation stakes")]
    PostOnlySupportsFlag,
    #[msg("Cannot change direction on an existing stake; unstake first")]
    StakeDirectionMismatch,
    #[msg("Moderation stake is still in its 24-hour cooldown window")]
    StakeCooldownActive,
    #[msg("Arithmetic overflow")]
    MathOverflow,
    #[msg("Post does not belong to the specified NGO")]
    PostNgoMismatch,
}
