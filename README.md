# OnlyMarms — 100% On-Chain OnlyFans for Wildlife & Science NGOs

> **0% platform cut · Zero servers · Zero IPFS · Ownerless & self-moderated by `$ONLYMARMS` holders.**

Born from the viral `$ONLYMARMS` story (when the 64-year Marmot Research Project at RMBL launched a G-rated OnlyFans to survive grant cuts), **OnlyMarms** is a 100% on-chain Solana patronage protocol where wildlife and science NGOs publish "uncensored" field content stored directly in Solana PDAs and receive **100% of every SOL, USDC, or `$ONLYMARMS` donation** directly to their wallet.

## Architecture Highlights

- **100% On-Chain Storage (`MediaAccount` PDAs):** No S3, no database, no IPFS. Uploaders compress photos in the browser to ~15–25 KB WebP and stream them in ~820-byte chunks straight into a Solana PDA (`init_media` → `write_media_chunk` → `finalize_media`). Uploaders pay their own Solana rent (~0.10–0.17 SOL per photo).
- **0% Platform Fee / Zero Custody:** `donate_sol` and `donate_spl` transfer 100% atomically straight to `ngo.payout_wallet` and record an on-chain `DonationReceipt` with an optional donor shoutout.
- **Trustless Self-Moderation (No Admin Required):**
  - Any NGO can register permissionlessly with just Solana account rent + a public social/domain proof URL (e.g. an X post or `/.well-known/onlymarms.txt`).
  - New NGOs enter the **Community Queue**. `$ONLYMARMS` holders stake tokens (self-custodial, 24h unstake cooldown) to **Vouch** legitimate NGOs onto the Verified Feed or **Flag** scams/spam posts into automatic quarantine.
- **Genesis NGO #0:** Pre-configured for **Marmot Research Project (M.A.D. Lab)** pointing directly to Prof. Julien Martin's wallet (`3VTgiXD9GhEtdKGxU19WP4TgwxbVTbQ8imSAR4yc9gaF`).

---

## Project Layout

- `programs/onlymarms/` — Anchor 0.32.1 Rust smart contract
- `tests/onlymarms.ts` — Full Anchor integration test suite
- `scripts/seed.ts` — One-time `initialize_platform` + Genesis NGO #0 seeder
- `app/` — 100% static Next.js 14 + Tailwind + Solana Wallet Adapter frontend (`output: "export"`)

---

## Quick Start

### 1. Run Rust Unit Tests & Build Static Frontend
```bash
cargo test --offline
cd app && npm run build
# Static site is exported to app/out/ — deploy free to Cloudflare Pages, GitHub Pages, or Vercel!
```

### 2. Deploy the Solana Program (Devnet or Mainnet)
> **Note:** Homebrew's `solana` package omits `cargo-build-sbf`. Install the official Agave CLI first if `cargo-build-sbf` is not in your PATH:
> ```bash
> sh -c "$(curl -sSfL https://release.anza.xyz/stable/install)"
> ```

Then build, test, and deploy:
```bash
# Run full localnet integration tests
anchor test

# Deploy to Devnet
solana config set --url devnet
anchor build
anchor deploy --provider.cluster devnet

# Initialize PlatformConfig + seed Marmot Research Project (NGO #0)
ANCHOR_PROVIDER_URL=https://api.devnet.solana.com \
ANCHOR_WALLET=~/.config/solana/id.json \
npx ts-node scripts/seed.ts
```

### 3. Make It Permanently Ownerless (Mainnet Endgame)
Once deployed and initialized on Mainnet-Beta, you can permanently revoke the program's upgrade authority so nobody (including you) can ever alter or shut it down:
```bash
solana program set-upgrade-authority 71LrA6BKzFXZFLXScMT6c6BunmEKdVFLdwxWW84D29fi --final
```
