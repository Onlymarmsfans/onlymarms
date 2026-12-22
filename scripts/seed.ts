import * as anchor from "@coral-xyz/anchor";
import { BN, Program } from "@coral-xyz/anchor";
import { PublicKey, SystemProgram, LAMPORTS_PER_SOL } from "@solana/web3.js";
import fs from "fs";
import path from "path";

/**
 * One-time deployment initializer & genesis seeder for Devnet or Mainnet.
 *
 * Usage:
 *   ANCHOR_PROVIDER_URL=https://api.devnet.solana.com \
 *   ANCHOR_WALLET=~/.config/solana/id.json \
 *   ONLYMARMS_MINT=HBrfYZgeLKdSvBBGnGkvAK4563pq8oBGpgNFAaespump \
 *   USDC_MINT=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v \
 *   npx ts-node scripts/seed.ts
 */
async function main() {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const idlPath = path.resolve(__dirname, "../target/idl/onlymarms.json");
  const idl = JSON.parse(fs.readFileSync(idlPath, "utf-8"));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const program = new Program<any>(idl, provider);

  const onlymarmsMint = new PublicKey(
    process.env.ONLYMARMS_MINT ||
      "HBrfYZgeLKdSvBBGnGkvAK4563pq8oBGpgNFAaespump"
  );
  const usdcMint = new PublicKey(
    process.env.USDC_MINT || "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
  );
  const marmotLabPayout = new PublicKey(
    process.env.GENESIS_PAYOUT_WALLET ||
      "3VTgiXD9GhEtdKGxU19WP4TgwxbVTbQ8imSAR4yc9gaF"
  );
  const genesisAuthority = process.env.GENESIS_AUTHORITY
    ? new PublicKey(process.env.GENESIS_AUTHORITY)
    : provider.wallet.publicKey;

  const u64Le = (n: number | bigint) => {
    const buf = Buffer.alloc(8);
    buf.writeBigUInt64LE(BigInt(n));
    return buf;
  };

  const [configPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("config")],
    program.programId
  );
  const [genesisNgoPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("ngo"), u64Le(0)],
    program.programId
  );

  const existing = await program.account.platformConfig.fetchNullable(
    configPda
  );
  if (!existing) {
    console.log("Initializing OnlyMarms platform & seeding Genesis NGO #0...");
    const tx = await program.methods
      .initializePlatform(
        new BN(100_000_000_000), // 100,000 $ONLYMARMS min vouch threshold (6 decimals)
        new BN(86_400), // 24-hour unstake cooldown
        genesisAuthority,
        marmotLabPayout,
        "Marmot Research Project (M.A.D. Lab)",
        "64 years of wild alpine marmot science in Colorado.",
        "One of the longest-running wild mammal studies on Earth (est. 1962 at RMBL). Led by Prof. Julien Martin & Dr. Daniel Blumstein. 100% of direct donations support field researchers and PhD students.",
        "https://juliengamartin.github.io/",
        "@OnlyMarmsRMBL",
        "https://x.com/PrJulienMartin/status/2083601082844860869"
      )
      .accounts({
        payer: provider.wallet.publicKey,
        onlymarmsMint,
        usdcMint,
        config: configPda,
        genesisNgo: genesisNgoPda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
    console.log("Initialized! Tx:", tx);
  } else {
    console.log("Platform already initialized at:", configPda.toBase58());
  }

  // Optionally seed an initial on-chain SVG post if caller is genesisAuthority
  if (genesisAuthority.equals(provider.wallet.publicKey)) {
    const ngo0 = await program.account.ngoProfile.fetch(genesisNgoPda);
    if (ngo0.postCount.toNumber() === 0) {
      console.log("Uploading genesis on-chain marmot SVG to MediaAccount PDA...");
      const svg = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520"><rect width="800" height="520" fill="#E0F6FF"/><ellipse cx="400" cy="390" rx="180" ry="48" fill="#94A3B8"/><ellipse cx="400" cy="315" rx="92" ry="70" fill="#8B5E3C"/><circle cx="400" cy="225" r="52" fill="#8B5E3C"/><circle cx="380" cy="218" r="7" fill="#0F172A"/><circle cx="420" cy="218" r="7" fill="#0F172A"/><rect x="348" y="298" width="104" height="38" rx="10" fill="#fff" stroke="#00AFF0" stroke-width="3"/><text x="400" y="322" text-anchor="middle" font-family="monospace" font-size="13" font-weight="700" fill="#00AFF0">ONLYMARMS</text><text x="400" y="480" text-anchor="middle" font-family="monospace" font-size="14" fill="#0F172A">100% ON-CHAIN SOLANA PDA · 0% PLATFORM FEE</text></svg>`,
        "utf-8"
      );

      const mediaId = Date.now();
      const [mediaPda] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("media"),
          provider.wallet.publicKey.toBuffer(),
          u64Le(mediaId),
        ],
        program.programId
      );

      await program.methods
        .initMedia(new BN(mediaId), "image/svg+xml", svg.length)
        .accounts({
          uploader: provider.wallet.publicKey,
          media: mediaPda,
          systemProgram: SystemProgram.programId,
        })
        .rpc();

      await program.methods
        .writeMediaChunk(svg)
        .accounts({
          uploader: provider.wallet.publicKey,
          media: mediaPda,
          systemProgram: SystemProgram.programId,
        })
        .rpc();

      await program.methods
        .finalizeMedia()
        .accounts({
          uploader: provider.wallet.publicKey,
          media: mediaPda,
        })
        .rpc();

      const [post0Pda] = PublicKey.findProgramAddressSync(
        [Buffer.from("post"), u64Le(0), u64Le(0)],
        program.programId
      );

      const postTx = await program.methods
        .createPost(
          "Genesis Drop: 100% On-Chain Alpine Marmot (Zero Servers, Zero IPFS)",
          "Stored directly as raw bytes inside a Solana PDA. Every lamport donated goes 100% straight to the Marmot Research Project wallet.",
          new BN(0) // Free genesis drop (set > 0 e.g. 2 * LAMPORTS_PER_SOL for milestone unlock)
        )
        .accounts({
          authority: provider.wallet.publicKey,
          ngo: genesisNgoPda,
          media: mediaPda,
          post: post0Pda,
          systemProgram: SystemProgram.programId,
        })
        .rpc();

      console.log("Genesis post published! Tx:", postTx);
      console.log("LAMPORTS_PER_SOL ref:", LAMPORTS_PER_SOL);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
