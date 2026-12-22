use anchor_lang::prelude::*;
use anchor_lang::system_program;
use anchor_spl::token::{self, CloseAccount, Mint, Token, TokenAccount, Transfer};

pub mod errors;
pub mod state;

use errors::OnlyMarmsError;
use state::*;

declare_id!("71LrA6BKzFXZFLXScMT6c6BunmEKdVFLdwxWW84D29fi");

#[program]
pub mod onlymarms {
    use super::*;

    /// One-time permissionless initialization. Sets global protocol parameters
    /// and seeds NGO #0 (Marmot Research Project / M.A.D. Lab) as genesis.
    /// No admin moderation key is stored — the platform is ownerless after init.
    pub fn initialize_platform(
        ctx: Context<InitializePlatform>,
        min_vouch_stake: u64,
        cooldown_secs: i64,
        genesis_authority: Pubkey,
        genesis_payout_wallet: Pubkey,
        genesis_name: String,
        genesis_tagline: String,
        genesis_bio: String,
        genesis_website_url: String,
        genesis_x_handle: String,
        genesis_proof_url: String,
    ) -> Result<()> {
        validate_ngo_strings(
            &genesis_name,
            &genesis_tagline,
            &genesis_bio,
            &genesis_website_url,
            &genesis_x_handle,
            &genesis_proof_url,
        )?;

        let config = &mut ctx.accounts.config;
        config.onlymarms_mint = ctx.accounts.onlymarms_mint.key();
        config.usdc_mint = ctx.accounts.usdc_mint.key();
        config.min_vouch_stake = min_vouch_stake;
        config.cooldown_secs = cooldown_secs;
        config.ngo_count = 1;
        config.total_donations_count = 0;
        config.bump = ctx.bumps.config;

        let ngo = &mut ctx.accounts.genesis_ngo;
        ngo.ngo_id = 0;
        ngo.authority = genesis_authority;
        ngo.payout_wallet = genesis_payout_wallet;
        ngo.name = genesis_name;
        ngo.tagline = genesis_tagline;
        ngo.bio = genesis_bio;
        ngo.website_url = genesis_website_url;
        ngo.x_handle = genesis_x_handle;
        ngo.proof_url = genesis_proof_url;
        ngo.avatar_media = Pubkey::default();
        ngo.vouch_stake = 0;
        ngo.flag_stake = 0;
        ngo.total_sol_lamports = 0;
        ngo.total_usdc_units = 0;
        ngo.total_onlymarms_units = 0;
        ngo.post_count = 0;
        ngo.donation_count = 0;
        ngo.is_genesis = true;
        ngo.created_at = Clock::get()?.unix_timestamp;
        ngo.bump = ctx.bumps.genesis_ngo;

        Ok(())
    }

    /// Permissionlessly register a new NGO. Starts in the Community Queue until
    /// $ONLYMARMS holders verify its social/domain proof and Vouch for it.
    pub fn register_ngo(
        ctx: Context<RegisterNgo>,
        payout_wallet: Pubkey,
        name: String,
        tagline: String,
        bio: String,
        website_url: String,
        x_handle: String,
        proof_url: String,
    ) -> Result<()> {
        validate_ngo_strings(&name, &tagline, &bio, &website_url, &x_handle, &proof_url)?;

        let config = &mut ctx.accounts.config;
        let ngo_id = config.ngo_count;
        config.ngo_count = config
            .ngo_count
            .checked_add(1)
            .ok_or(OnlyMarmsError::MathOverflow)?;

        let ngo = &mut ctx.accounts.ngo;
        ngo.ngo_id = ngo_id;
        ngo.authority = ctx.accounts.authority.key();
        ngo.payout_wallet = payout_wallet;
        ngo.name = name;
        ngo.tagline = tagline;
        ngo.bio = bio;
        ngo.website_url = website_url;
        ngo.x_handle = x_handle;
        ngo.proof_url = proof_url;
        ngo.avatar_media = Pubkey::default();
        ngo.vouch_stake = 0;
        ngo.flag_stake = 0;
        ngo.total_sol_lamports = 0;
        ngo.total_usdc_units = 0;
        ngo.total_onlymarms_units = 0;
        ngo.post_count = 0;
        ngo.donation_count = 0;
        ngo.is_genesis = false;
        ngo.created_at = Clock::get()?.unix_timestamp;
        ngo.bump = ctx.bumps.ngo;

        Ok(())
    }

    /// Update an NGO's metadata, proof URL, payout wallet, or on-chain avatar.
    pub fn update_ngo(
        ctx: Context<UpdateNgo>,
        payout_wallet: Pubkey,
        name: String,
        tagline: String,
        bio: String,
        website_url: String,
        x_handle: String,
        proof_url: String,
        avatar_media: Pubkey,
    ) -> Result<()> {
        validate_ngo_strings(&name, &tagline, &bio, &website_url, &x_handle, &proof_url)?;

        let ngo = &mut ctx.accounts.ngo;
        ngo.payout_wallet = payout_wallet;
        ngo.name = name;
        ngo.tagline = tagline;
        ngo.bio = bio;
        ngo.website_url = website_url;
        ngo.x_handle = x_handle;
        ngo.proof_url = proof_url;
        ngo.avatar_media = avatar_media;

        Ok(())
    }

    /// Start a chunked on-chain media upload (WebP / PNG / SVG up to 100 KB).
    /// Uploader pays Solana rent directly; no off-chain storage or servers.
    pub fn init_media(
        ctx: Context<InitMedia>,
        media_id: u64,
        mime_type: String,
        total_size: u32,
    ) -> Result<()> {
        require!(!mime_type.is_empty(), OnlyMarmsError::EmptyField);
        require!(mime_type.len() <= MAX_MIME_LEN, OnlyMarmsError::StringTooLong);
        require!(
            total_size > 0 && total_size <= MAX_MEDIA_BYTES,
            OnlyMarmsError::InvalidMediaSize
        );

        let media = &mut ctx.accounts.media;
        media.uploader = ctx.accounts.uploader.key();
        media.media_id = media_id;
        media.mime_type = mime_type;
        media.total_size = total_size;
        media.bytes_written = 0;
        media.finalized = false;
        media.bump = ctx.bumps.media;
        media.data = Vec::new();

        Ok(())
    }

    /// Append a chunk (~800–900 bytes per tx) to an unfinalized MediaAccount,
    /// dynamically reallocating account space and topping up rent.
    pub fn write_media_chunk(ctx: Context<WriteMediaChunk>, chunk: Vec<u8>) -> Result<()> {
        let media = &mut ctx.accounts.media;
        require!(!media.finalized, OnlyMarmsError::MediaAlreadyFinalized);
        require!(!chunk.is_empty(), OnlyMarmsError::InvalidMediaChunk);

        let new_len = media
            .bytes_written
            .checked_add(chunk.len() as u32)
            .ok_or(OnlyMarmsError::MathOverflow)?;
        require!(new_len <= media.total_size, OnlyMarmsError::InvalidMediaChunk);

        media.data.extend_from_slice(&chunk);
        media.bytes_written = new_len;

        Ok(())
    }

    /// Lock a completed MediaAccount so its bytes become immutable on-chain.
    pub fn finalize_media(ctx: Context<FinalizeMedia>) -> Result<()> {
        let media = &mut ctx.accounts.media;
        require!(!media.finalized, OnlyMarmsError::MediaAlreadyFinalized);
        require!(
            media.bytes_written == media.total_size,
            OnlyMarmsError::MediaIncomplete
        );
        media.finalized = true;
        Ok(())
    }

    /// Close an abandoned, unfinalized MediaAccount and refund rent to the uploader.
    pub fn close_unfinalized_media(ctx: Context<CloseUnfinalizedMedia>) -> Result<()> {
        require!(
            !ctx.accounts.media.finalized,
            OnlyMarmsError::MediaAlreadyFinalized
        );
        Ok(())
    }

    /// Publish an OnlyMarms post referencing a finalized on-chain MediaAccount.
    /// `unlock_goal_lamports == 0` means free; `> 0` creates a community milestone unlock.
    pub fn create_post(
        ctx: Context<CreatePost>,
        teaser_title: String,
        caption: String,
        unlock_goal_lamports: u64,
    ) -> Result<()> {
        require!(!teaser_title.is_empty(), OnlyMarmsError::EmptyField);
        require!(
            teaser_title.len() <= MAX_TEASER_LEN,
            OnlyMarmsError::StringTooLong
        );
        require!(
            caption.len() <= MAX_CAPTION_LEN,
            OnlyMarmsError::StringTooLong
        );
        require!(
            ctx.accounts.media.finalized,
            OnlyMarmsError::MediaNotFinalized
        );

        let ngo = &mut ctx.accounts.ngo;
        let post_index = ngo.post_count;
        ngo.post_count = ngo
            .post_count
            .checked_add(1)
            .ok_or(OnlyMarmsError::MathOverflow)?;

        let post = &mut ctx.accounts.post;
        post.ngo_id = ngo.ngo_id;
        post.post_index = post_index;
        post.media_pubkey = ctx.accounts.media.key();
        post.teaser_title = teaser_title;
        post.caption = caption;
        post.unlock_goal_lamports = unlock_goal_lamports;
        post.raised_lamports = 0;
        post.raised_usdc_units = 0;
        post.raised_onlymarms_units = 0;
        post.flag_stake = 0;
        post.created_at = Clock::get()?.unix_timestamp;
        post.bump = ctx.bumps.post;

        Ok(())
    }

    /// Donate native SOL directly (100%, 0% fee) to an NGO's payout wallet.
    /// Optionally credits a specific post's community milestone unlock bar.
    pub fn donate_sol(
        ctx: Context<DonateSol>,
        amount_lamports: u64,
        message: String,
    ) -> Result<()> {
        require!(amount_lamports > 0, OnlyMarmsError::ZeroAmount);
        require!(
            message.len() <= MAX_MESSAGE_LEN,
            OnlyMarmsError::StringTooLong
        );

        system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                system_program::Transfer {
                    from: ctx.accounts.donor.to_account_info(),
                    to: ctx.accounts.ngo_payout_wallet.to_account_info(),
                },
            ),
            amount_lamports,
        )?;

        let config = &mut ctx.accounts.config;
        config.total_donations_count = config
            .total_donations_count
            .checked_add(1)
            .ok_or(OnlyMarmsError::MathOverflow)?;

        let ngo = &mut ctx.accounts.ngo;
        let donation_index = ngo.donation_count;
        ngo.donation_count = ngo
            .donation_count
            .checked_add(1)
            .ok_or(OnlyMarmsError::MathOverflow)?;
        ngo.total_sol_lamports = ngo
            .total_sol_lamports
            .checked_add(amount_lamports)
            .ok_or(OnlyMarmsError::MathOverflow)?;

        let (has_post, post_index) = if let Some(post) = ctx.accounts.post.as_mut() {
            require!(post.ngo_id == ngo.ngo_id, OnlyMarmsError::PostNgoMismatch);
            post.raised_lamports = post
                .raised_lamports
                .checked_add(amount_lamports)
                .ok_or(OnlyMarmsError::MathOverflow)?;
            (true, post.post_index)
        } else {
            (false, 0)
        };

        let receipt = &mut ctx.accounts.receipt;
        receipt.donor = ctx.accounts.donor.key();
        receipt.ngo_id = ngo.ngo_id;
        receipt.donation_index = donation_index;
        receipt.has_post = has_post;
        receipt.post_index = post_index;
        receipt.token_kind = TOKEN_KIND_SOL;
        receipt.amount = amount_lamports;
        receipt.message = message;
        receipt.timestamp = Clock::get()?.unix_timestamp;
        receipt.bump = ctx.bumps.receipt;

        Ok(())
    }

    /// Donate USDC or $ONLYMARMS directly (100%, 0% fee) to an NGO's payout ATA.
    pub fn donate_spl(ctx: Context<DonateSpl>, amount: u64, message: String) -> Result<()> {
        require!(amount > 0, OnlyMarmsError::ZeroAmount);
        require!(
            message.len() <= MAX_MESSAGE_LEN,
            OnlyMarmsError::StringTooLong
        );

        let mint_key = ctx.accounts.mint.key();
        let token_kind = if mint_key == ctx.accounts.config.usdc_mint {
            TOKEN_KIND_USDC
        } else if mint_key == ctx.accounts.config.onlymarms_mint {
            TOKEN_KIND_ONLYMARMS
        } else {
            return err!(OnlyMarmsError::UnsupportedMint);
        };

        require!(
            ctx.accounts.ngo_token_account.owner == ctx.accounts.ngo.payout_wallet,
            OnlyMarmsError::InvalidRecipientWallet
        );

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.donor_token_account.to_account_info(),
                    to: ctx.accounts.ngo_token_account.to_account_info(),
                    authority: ctx.accounts.donor.to_account_info(),
                },
            ),
            amount,
        )?;

        let config = &mut ctx.accounts.config;
        config.total_donations_count = config
            .total_donations_count
            .checked_add(1)
            .ok_or(OnlyMarmsError::MathOverflow)?;

        let ngo = &mut ctx.accounts.ngo;
        let donation_index = ngo.donation_count;
        ngo.donation_count = ngo
            .donation_count
            .checked_add(1)
            .ok_or(OnlyMarmsError::MathOverflow)?;

        if token_kind == TOKEN_KIND_USDC {
            ngo.total_usdc_units = ngo
                .total_usdc_units
                .checked_add(amount)
                .ok_or(OnlyMarmsError::MathOverflow)?;
        } else {
            ngo.total_onlymarms_units = ngo
                .total_onlymarms_units
                .checked_add(amount)
                .ok_or(OnlyMarmsError::MathOverflow)?;
        }

        let (has_post, post_index) = if let Some(post) = ctx.accounts.post.as_mut() {
            require!(post.ngo_id == ngo.ngo_id, OnlyMarmsError::PostNgoMismatch);
            if token_kind == TOKEN_KIND_USDC {
                post.raised_usdc_units = post
                    .raised_usdc_units
                    .checked_add(amount)
                    .ok_or(OnlyMarmsError::MathOverflow)?;
            } else {
                post.raised_onlymarms_units = post
                    .raised_onlymarms_units
                    .checked_add(amount)
                    .ok_or(OnlyMarmsError::MathOverflow)?;
            }
            (true, post.post_index)
        } else {
            (false, 0)
        };

        let receipt = &mut ctx.accounts.receipt;
        receipt.donor = ctx.accounts.donor.key();
        receipt.ngo_id = ngo.ngo_id;
        receipt.donation_index = donation_index;
        receipt.has_post = has_post;
        receipt.post_index = post_index;
        receipt.token_kind = token_kind;
        receipt.amount = amount;
        receipt.message = message;
        receipt.timestamp = Clock::get()?.unix_timestamp;
        receipt.bump = ctx.bumps.receipt;

        Ok(())
    }

    /// Stake $ONLYMARMS to Vouch (direction=0) or Flag (direction=1) an NGO.
    /// Self-custodial curation: tokens remain withdrawable after cooldown_secs.
    pub fn stake_ngo_moderation(
        ctx: Context<StakeNgoModeration>,
        direction: u8,
        amount: u64,
    ) -> Result<()> {
        require!(amount > 0, OnlyMarmsError::ZeroAmount);
        require!(
            direction == DIRECTION_VOUCH || direction == DIRECTION_FLAG,
            OnlyMarmsError::InvalidModerationDirection
        );

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.staker_token_account.to_account_info(),
                    to: ctx.accounts.stake_vault.to_account_info(),
                    authority: ctx.accounts.staker.to_account_info(),
                },
            ),
            amount,
        )?;

        let now = Clock::get()?.unix_timestamp;
        let stake = &mut ctx.accounts.stake;
        if stake.amount == 0 {
            stake.staker = ctx.accounts.staker.key();
            stake.target_kind = TARGET_KIND_NGO;
            stake.target_pubkey = ctx.accounts.ngo.key();
            stake.direction = direction;
            stake.bump = ctx.bumps.stake;
        } else {
            require!(
                stake.direction == direction,
                OnlyMarmsError::StakeDirectionMismatch
            );
        }

        stake.amount = stake
            .amount
            .checked_add(amount)
            .ok_or(OnlyMarmsError::MathOverflow)?;
        stake.unlock_at = now
            .checked_add(ctx.accounts.config.cooldown_secs)
            .ok_or(OnlyMarmsError::MathOverflow)?;

        let ngo = &mut ctx.accounts.ngo;
        if direction == DIRECTION_VOUCH {
            ngo.vouch_stake = ngo
                .vouch_stake
                .checked_add(amount)
                .ok_or(OnlyMarmsError::MathOverflow)?;
        } else {
            ngo.flag_stake = ngo
                .flag_stake
                .checked_add(amount)
                .ok_or(OnlyMarmsError::MathOverflow)?;
        }

        Ok(())
    }

    /// Withdraw $ONLYMARMS moderation stake on an NGO after cooldown expires.
    pub fn unstake_ngo_moderation(ctx: Context<UnstakeNgoModeration>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let stake = &ctx.accounts.stake;
        require!(now >= stake.unlock_at, OnlyMarmsError::StakeCooldownActive);

        let amount = stake.amount;
        let direction = stake.direction;
        let staker_key = ctx.accounts.staker.key();
        let ngo_key = ctx.accounts.ngo.key();
        let target_kind_bytes = [TARGET_KIND_NGO];
        let bump_bytes = [stake.bump];
        let signer_seeds: &[&[&[u8]]] = &[&[
            b"stake",
            staker_key.as_ref(),
            &target_kind_bytes,
            ngo_key.as_ref(),
            &bump_bytes,
        ]];

        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.stake_vault.to_account_info(),
                    to: ctx.accounts.staker_token_account.to_account_info(),
                    authority: ctx.accounts.stake.to_account_info(),
                },
                signer_seeds,
            ),
            amount,
        )?;

        token::close_account(CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            CloseAccount {
                account: ctx.accounts.stake_vault.to_account_info(),
                destination: ctx.accounts.staker.to_account_info(),
                authority: ctx.accounts.stake.to_account_info(),
            },
            signer_seeds,
        ))?;

        let ngo = &mut ctx.accounts.ngo;
        if direction == DIRECTION_VOUCH {
            ngo.vouch_stake = ngo.vouch_stake.saturating_sub(amount);
        } else {
            ngo.flag_stake = ngo.flag_stake.saturating_sub(amount);
        }

        Ok(())
    }

    /// Stake $ONLYMARMS to Flag (quarantine/blur) a spam or NSFW post.
    pub fn flag_post(ctx: Context<FlagPost>, amount: u64) -> Result<()> {
        require!(amount > 0, OnlyMarmsError::ZeroAmount);

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.staker_token_account.to_account_info(),
                    to: ctx.accounts.stake_vault.to_account_info(),
                    authority: ctx.accounts.staker.to_account_info(),
                },
            ),
            amount,
        )?;

        let now = Clock::get()?.unix_timestamp;
        let stake = &mut ctx.accounts.stake;
        if stake.amount == 0 {
            stake.staker = ctx.accounts.staker.key();
            stake.target_kind = TARGET_KIND_POST;
            stake.target_pubkey = ctx.accounts.post.key();
            stake.direction = DIRECTION_FLAG;
            stake.bump = ctx.bumps.stake;
        }
        stake.amount = stake
            .amount
            .checked_add(amount)
            .ok_or(OnlyMarmsError::MathOverflow)?;
        stake.unlock_at = now
            .checked_add(ctx.accounts.config.cooldown_secs)
            .ok_or(OnlyMarmsError::MathOverflow)?;

        let post = &mut ctx.accounts.post;
        post.flag_stake = post
            .flag_stake
            .checked_add(amount)
            .ok_or(OnlyMarmsError::MathOverflow)?;

        Ok(())
    }

    /// Withdraw $ONLYMARMS flag stake on a post after cooldown expires.
    pub fn unflag_post(ctx: Context<UnflagPost>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let stake = &ctx.accounts.stake;
        require!(now >= stake.unlock_at, OnlyMarmsError::StakeCooldownActive);

        let amount = stake.amount;
        let staker_key = ctx.accounts.staker.key();
        let post_key = ctx.accounts.post.key();
        let target_kind_bytes = [TARGET_KIND_POST];
        let bump_bytes = [stake.bump];
        let signer_seeds: &[&[&[u8]]] = &[&[
            b"stake",
            staker_key.as_ref(),
            &target_kind_bytes,
            post_key.as_ref(),
            &bump_bytes,
        ]];

        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.stake_vault.to_account_info(),
                    to: ctx.accounts.staker_token_account.to_account_info(),
                    authority: ctx.accounts.stake.to_account_info(),
                },
                signer_seeds,
            ),
            amount,
        )?;

        token::close_account(CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            CloseAccount {
                account: ctx.accounts.stake_vault.to_account_info(),
                destination: ctx.accounts.staker.to_account_info(),
                authority: ctx.accounts.stake.to_account_info(),
            },
            signer_seeds,
        ))?;

        let post = &mut ctx.accounts.post;
        post.flag_stake = post.flag_stake.saturating_sub(amount);

        Ok(())
    }
}

fn validate_ngo_strings(
    name: &str,
    tagline: &str,
    bio: &str,
    website_url: &str,
    x_handle: &str,
    proof_url: &str,
) -> Result<()> {
    require!(!name.is_empty(), OnlyMarmsError::EmptyField);
    require!(name.len() <= MAX_NAME_LEN, OnlyMarmsError::StringTooLong);
    require!(
        tagline.len() <= MAX_TAGLINE_LEN,
        OnlyMarmsError::StringTooLong
    );
    require!(bio.len() <= MAX_BIO_LEN, OnlyMarmsError::StringTooLong);
    require!(
        website_url.len() <= MAX_URL_LEN,
        OnlyMarmsError::StringTooLong
    );
    require!(
        x_handle.len() <= MAX_HANDLE_LEN,
        OnlyMarmsError::StringTooLong
    );
    require!(proof_url.len() <= MAX_URL_LEN, OnlyMarmsError::StringTooLong);
    Ok(())
}

// ---------------------------------------------------------------------------
// Accounts Contexts
// ---------------------------------------------------------------------------

#[derive(Accounts)]
pub struct InitializePlatform<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    pub onlymarms_mint: Account<'info, Mint>,
    pub usdc_mint: Account<'info, Mint>,

    #[account(
        init,
        payer = payer,
        space = PlatformConfig::SPACE,
        seeds = [b"config"],
        bump
    )]
    pub config: Account<'info, PlatformConfig>,

    #[account(
        init,
        payer = payer,
        space = NgoProfile::SPACE,
        seeds = [b"ngo", 0u64.to_le_bytes().as_ref()],
        bump
    )]
    pub genesis_ngo: Account<'info, NgoProfile>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct RegisterNgo<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, PlatformConfig>,

    #[account(
        init,
        payer = authority,
        space = NgoProfile::SPACE,
        seeds = [b"ngo", config.ngo_count.to_le_bytes().as_ref()],
        bump
    )]
    pub ngo: Account<'info, NgoProfile>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateNgo<'info> {
    pub authority: Signer<'info>,

    #[account(
        mut,
        seeds = [b"ngo", ngo.ngo_id.to_le_bytes().as_ref()],
        bump = ngo.bump,
        has_one = authority @ OnlyMarmsError::UnauthorizedNgoAuthority
    )]
    pub ngo: Account<'info, NgoProfile>,
}

#[derive(Accounts)]
#[instruction(media_id: u64)]
pub struct InitMedia<'info> {
    #[account(mut)]
    pub uploader: Signer<'info>,

    #[account(
        init,
        payer = uploader,
        space = MediaAccount::HEADER_SPACE,
        seeds = [b"media", uploader.key().as_ref(), media_id.to_le_bytes().as_ref()],
        bump
    )]
    pub media: Account<'info, MediaAccount>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(chunk: Vec<u8>)]
pub struct WriteMediaChunk<'info> {
    #[account(mut)]
    pub uploader: Signer<'info>,

    #[account(
        mut,
        seeds = [b"media", uploader.key().as_ref(), media.media_id.to_le_bytes().as_ref()],
        bump = media.bump,
        has_one = uploader @ OnlyMarmsError::UnauthorizedUploader,
        realloc = MediaAccount::space_for_len(media.data.len() + chunk.len()),
        realloc::payer = uploader,
        realloc::zero = false
    )]
    pub media: Account<'info, MediaAccount>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct FinalizeMedia<'info> {
    pub uploader: Signer<'info>,

    #[account(
        mut,
        seeds = [b"media", uploader.key().as_ref(), media.media_id.to_le_bytes().as_ref()],
        bump = media.bump,
        has_one = uploader @ OnlyMarmsError::UnauthorizedUploader
    )]
    pub media: Account<'info, MediaAccount>,
}

#[derive(Accounts)]
pub struct CloseUnfinalizedMedia<'info> {
    #[account(mut)]
    pub uploader: Signer<'info>,

    #[account(
        mut,
        close = uploader,
        seeds = [b"media", uploader.key().as_ref(), media.media_id.to_le_bytes().as_ref()],
        bump = media.bump,
        has_one = uploader @ OnlyMarmsError::UnauthorizedUploader
    )]
    pub media: Account<'info, MediaAccount>,
}

#[derive(Accounts)]
pub struct CreatePost<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        mut,
        seeds = [b"ngo", ngo.ngo_id.to_le_bytes().as_ref()],
        bump = ngo.bump,
        has_one = authority @ OnlyMarmsError::UnauthorizedNgoAuthority
    )]
    pub ngo: Account<'info, NgoProfile>,

    pub media: Account<'info, MediaAccount>,

    #[account(
        init,
        payer = authority,
        space = PostAccount::SPACE,
        seeds = [b"post", ngo.ngo_id.to_le_bytes().as_ref(), ngo.post_count.to_le_bytes().as_ref()],
        bump
    )]
    pub post: Account<'info, PostAccount>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct DonateSol<'info> {
    #[account(mut)]
    pub donor: Signer<'info>,

    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, PlatformConfig>,

    #[account(
        mut,
        seeds = [b"ngo", ngo.ngo_id.to_le_bytes().as_ref()],
        bump = ngo.bump
    )]
    pub ngo: Account<'info, NgoProfile>,

    /// CHECK: Verified against ngo.payout_wallet constraint.
    #[account(mut, address = ngo.payout_wallet @ OnlyMarmsError::InvalidRecipientWallet)]
    pub ngo_payout_wallet: UncheckedAccount<'info>,

    #[account(mut)]
    pub post: Option<Account<'info, PostAccount>>,

    #[account(
        init,
        payer = donor,
        space = DonationReceipt::SPACE,
        seeds = [b"donation", ngo.ngo_id.to_le_bytes().as_ref(), ngo.donation_count.to_le_bytes().as_ref()],
        bump
    )]
    pub receipt: Account<'info, DonationReceipt>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct DonateSpl<'info> {
    #[account(mut)]
    pub donor: Signer<'info>,

    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, PlatformConfig>,

    #[account(
        mut,
        seeds = [b"ngo", ngo.ngo_id.to_le_bytes().as_ref()],
        bump = ngo.bump
    )]
    pub ngo: Account<'info, NgoProfile>,

    pub mint: Account<'info, Mint>,

    #[account(mut, token::mint = mint, token::authority = donor)]
    pub donor_token_account: Account<'info, TokenAccount>,

    #[account(mut, token::mint = mint)]
    pub ngo_token_account: Account<'info, TokenAccount>,

    #[account(mut)]
    pub post: Option<Account<'info, PostAccount>>,

    #[account(
        init,
        payer = donor,
        space = DonationReceipt::SPACE,
        seeds = [b"donation", ngo.ngo_id.to_le_bytes().as_ref(), ngo.donation_count.to_le_bytes().as_ref()],
        bump
    )]
    pub receipt: Account<'info, DonationReceipt>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct StakeNgoModeration<'info> {
    #[account(mut)]
    pub staker: Signer<'info>,

    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, PlatformConfig>,

    #[account(
        mut,
        seeds = [b"ngo", ngo.ngo_id.to_le_bytes().as_ref()],
        bump = ngo.bump
    )]
    pub ngo: Account<'info, NgoProfile>,

    #[account(address = config.onlymarms_mint @ OnlyMarmsError::UnsupportedMint)]
    pub onlymarms_mint: Account<'info, Mint>,

    #[account(mut, token::mint = onlymarms_mint, token::authority = staker)]
    pub staker_token_account: Account<'info, TokenAccount>,

    #[account(
        init_if_needed,
        payer = staker,
        space = ModerationStake::SPACE,
        seeds = [b"stake", staker.key().as_ref(), &[TARGET_KIND_NGO], ngo.key().as_ref()],
        bump
    )]
    pub stake: Account<'info, ModerationStake>,

    #[account(
        init_if_needed,
        payer = staker,
        token::mint = onlymarms_mint,
        token::authority = stake,
        seeds = [b"stake_vault", stake.key().as_ref()],
        bump
    )]
    pub stake_vault: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UnstakeNgoModeration<'info> {
    #[account(mut)]
    pub staker: Signer<'info>,

    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, PlatformConfig>,

    #[account(
        mut,
        seeds = [b"ngo", ngo.ngo_id.to_le_bytes().as_ref()],
        bump = ngo.bump
    )]
    pub ngo: Account<'info, NgoProfile>,

    #[account(mut, token::mint = config.onlymarms_mint, token::authority = staker)]
    pub staker_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        close = staker,
        seeds = [b"stake", staker.key().as_ref(), &[TARGET_KIND_NGO], ngo.key().as_ref()],
        bump = stake.bump,
        has_one = staker
    )]
    pub stake: Account<'info, ModerationStake>,

    #[account(
        mut,
        seeds = [b"stake_vault", stake.key().as_ref()],
        bump
    )]
    pub stake_vault: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct FlagPost<'info> {
    #[account(mut)]
    pub staker: Signer<'info>,

    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, PlatformConfig>,

    #[account(
        mut,
        seeds = [b"post", post.ngo_id.to_le_bytes().as_ref(), post.post_index.to_le_bytes().as_ref()],
        bump = post.bump
    )]
    pub post: Account<'info, PostAccount>,

    #[account(address = config.onlymarms_mint @ OnlyMarmsError::UnsupportedMint)]
    pub onlymarms_mint: Account<'info, Mint>,

    #[account(mut, token::mint = onlymarms_mint, token::authority = staker)]
    pub staker_token_account: Account<'info, TokenAccount>,

    #[account(
        init_if_needed,
        payer = staker,
        space = ModerationStake::SPACE,
        seeds = [b"stake", staker.key().as_ref(), &[TARGET_KIND_POST], post.key().as_ref()],
        bump
    )]
    pub stake: Account<'info, ModerationStake>,

    #[account(
        init_if_needed,
        payer = staker,
        token::mint = onlymarms_mint,
        token::authority = stake,
        seeds = [b"stake_vault", stake.key().as_ref()],
        bump
    )]
    pub stake_vault: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UnflagPost<'info> {
    #[account(mut)]
    pub staker: Signer<'info>,

    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, PlatformConfig>,

    #[account(
        mut,
        seeds = [b"post", post.ngo_id.to_le_bytes().as_ref(), post.post_index.to_le_bytes().as_ref()],
        bump = post.bump
    )]
    pub post: Account<'info, PostAccount>,

    #[account(mut, token::mint = config.onlymarms_mint, token::authority = staker)]
    pub staker_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        close = staker,
        seeds = [b"stake", staker.key().as_ref(), &[TARGET_KIND_POST], post.key().as_ref()],
        bump = stake.bump,
        has_one = staker
    )]
    pub stake: Account<'info, ModerationStake>,

    #[account(
        mut,
        seeds = [b"stake_vault", stake.key().as_ref()],
        bump
    )]
    pub stake_vault: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_space_calculations() {
        assert!(PlatformConfig::SPACE >= 8 + 32 + 32 + 8 + 8 + 8 + 8 + 1);
        assert_eq!(MediaAccount::space_for_len(0), MediaAccount::HEADER_SPACE);
        assert_eq!(
            MediaAccount::space_for_len(1024),
            MediaAccount::HEADER_SPACE + 1024
        );
        assert!(NgoProfile::SPACE < 10_240);
        assert!(PostAccount::SPACE < 10_240);
        assert!(DonationReceipt::SPACE < 10_240);
        assert!(ModerationStake::SPACE < 10_240);
    }

    #[test]
    fn test_validate_ngo_strings() {
        assert!(validate_ngo_strings(
            "Marmot Research Project",
            "64 years of alpine marmot science",
            "Tracking yellow-bellied marmots in Colorado since 1962.",
            "https://juliengamartin.github.io/",
            "@OnlyMarmsRMBL",
            "https://x.com/PrJulienMartin/status/2083601082844860869"
        )
        .is_ok());

        // Empty name should fail
        assert!(validate_ngo_strings("", "tag", "bio", "", "", "").is_err());

        // Oversized name should fail
        let long_name = "a".repeat(MAX_NAME_LEN + 1);
        assert!(validate_ngo_strings(&long_name, "tag", "bio", "", "", "").is_err());
    }
}
