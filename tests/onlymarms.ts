import * as anchor from "@coral-xyz/anchor";
import { Program, BN } from "@coral-xyz/anchor";
import {
  Keypair,
  PublicKey,
  SystemProgram,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import {
  createMint,
  createAccount,
  mintTo,
  getAccount,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { expect } from "chai";

describe("onlymarms (100% on-chain Solana protocol)", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const program = anchor.workspace.Onlymarms as Program<any>;
  const payer = (provider.wallet as anchor.Wallet).payer;

  let onlymarmsMint: PublicKey;
  let usdcMint: PublicKey;
  let configPda: PublicKey;
  let genesisNgoPda: PublicKey;
  const genesisPayout = Keypair.generate();
  const communityNgoAuth = Keypair.generate();
  const communityNgoPayout = Keypair.generate();
  const donor = Keypair.generate();
  const curator = Keypair.generate();

  let donorUsdcAta: PublicKey;
  let ngoUsdcAta: PublicKey;
  let curatorOnlyMarmsAta: PublicKey;

  const u64Le = (n: number | bigint) => {
    const buf = Buffer.alloc(8);
    buf.writeBigUInt64LE(BigInt(n));
    return buf;
  };

  before(async () => {
    for (const kp of [communityNgoAuth, donor, curator]) {
      const sig = await provider.connection.requestAirdrop(
        kp.publicKey,
        5 * LAMPORTS_PER_SOL
      );
      await provider.connection.confirmTransaction(sig);
    }

    onlymarmsMint = await createMint(
      provider.connection,
      payer,
      payer.publicKey,
      null,
      6
    );
    usdcMint = await createMint(
      provider.connection,
      payer,
      payer.publicKey,
      null,
      6
    );

    donorUsdcAta = await createAccount(
      provider.connection,
      payer,
      usdcMint,
      donor.publicKey
    );
    ngoUsdcAta = await createAccount(
      provider.connection,
      payer,
      usdcMint,
      genesisPayout.publicKey
    );
    curatorOnlyMarmsAta = await createAccount(
      provider.connection,
      payer,
      onlymarmsMint,
      curator.publicKey
    );

    await mintTo(
      provider.connection,
      payer,
      usdcMint,
      donorUsdcAta,
      payer,
      500_000_000 // 500 USDC
    );
    await mintTo(
      provider.connection,
      payer,
      onlymarmsMint,
      curatorOnlyMarmsAta,
      payer,
      1_000_000_000_000 // 1,000,000 $ONLYMARMS
    );

    [configPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("config")],
      program.programId
    );
    [genesisNgoPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("ngo"), u64Le(0)],
      program.programId
    );
  });

  it("initializes platform and seeds Marmot Research Project as genesis NGO #0", async () => {
    await program.methods
      .initializePlatform(
        new BN(100_000_000_000), // 100k $ONLYMARMS min vouch
        new BN(1), // 1s cooldown for test speed (86400 on mainnet)
        payer.publicKey,
        genesisPayout.publicKey,
        "Marmot Research Project (M.A.D. Lab)",
        "64 years of wild alpine marmot science in Colorado.",
        "Running since 1962 at Rocky Mountain Biological Laboratory. 100% of direct donations support field researchers and PhD students.",
        "https://juliengamartin.github.io/",
        "@OnlyMarmsRMBL",
        "https://x.com/PrJulienMartin/status/2083601082844860869"
      )
      .accounts({
        payer: payer.publicKey,
        onlymarmsMint,
        usdcMint,
        config: configPda,
        genesisNgo: genesisNgoPda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    const config = await program.account.platformConfig.fetch(configPda);
    expect(config.ngoCount.toNumber()).to.equal(1);

    const ngo0 = await program.account.ngoProfile.fetch(genesisNgoPda);
    expect(ngo0.isGenesis).to.equal(true);
    expect(ngo0.name).to.include("Marmot Research Project");
  });

  it("uploads a chunked on-chain image to a MediaAccount and verifies byte-for-byte integrity", async () => {
    const svgPayload = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#00AFF0"/><circle cx="60" cy="60" r="36" fill="#7C5C3E"/><text x="60" y="108" text-anchor="middle" fill="#fff" font-size="12">ON-CHAIN MARM</text></svg>`,
      "utf-8"
    );
    const mediaId = 1;
    const [mediaPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("media"), payer.publicKey.toBuffer(), u64Le(mediaId)],
      program.programId
    );

    await program.methods
      .initMedia(new BN(mediaId), "image/svg+xml", svgPayload.length)
      .accounts({
        uploader: payer.publicKey,
        media: mediaPda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    // Write in 64-byte chunks to exercise dynamic realloc
    const chunkSize = 64;
    for (let offset = 0; offset < svgPayload.length; offset += chunkSize) {
      const slice = svgPayload.subarray(offset, offset + chunkSize);
      await program.methods
        .writeMediaChunk(slice)
        .accounts({
          uploader: payer.publicKey,
          media: mediaPda,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
    }

    await program.methods
      .finalizeMedia()
      .accounts({
        uploader: payer.publicKey,
        media: mediaPda,
      })
      .rpc();

    const media = await program.account.mediaAccount.fetch(mediaPda);
    expect(media.finalized).to.equal(true);
    expect(Buffer.from(media.data).toString("utf-8")).to.equal(
      svgPayload.toString("utf-8")
    );

    // Create a milestone-locked post pointing to this on-chain media
    const [post0Pda] = PublicKey.findProgramAddressSync(
      [Buffer.from("post"), u64Le(0), u64Le(0)],
      program.programId
    );

    await program.methods
      .createPost(
        "Uncensored: Alpine Marmot Sunbathing Completely Exposed (18+ months old)",
        "Field cam shot from Gothic, Colorado. Unlock this on-chain photo for everyone!",
        new BN(0.2 * LAMPORTS_PER_SOL)
      )
      .accounts({
        authority: payer.publicKey,
        ngo: genesisNgoPda,
        media: mediaPda,
        post: post0Pda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    const post0 = await program.account.postAccount.fetch(post0Pda);
    expect(post0.mediaPubkey.toBase58()).to.equal(mediaPda.toBase58());
    expect(post0.unlockGoalLamports.toNumber()).to.equal(0.2 * LAMPORTS_PER_SOL);
  });

  it("routes 100% of SOL and USDC donations directly to NGO payout wallet and unlocks post milestone", async () => {
    const [post0Pda] = PublicKey.findProgramAddressSync(
      [Buffer.from("post"), u64Le(0), u64Le(0)],
      program.programId
    );
    const [receipt0Pda] = PublicKey.findProgramAddressSync(
      [Buffer.from("donation"), u64Le(0), u64Le(0)],
      program.programId
    );

    const beforeBalance = await provider.connection.getBalance(
      genesisPayout.publicKey
    );

    await program.methods
      .donateSol(new BN(0.25 * LAMPORTS_PER_SOL), "For the alpine chonks!")
      .accounts({
        donor: donor.publicKey,
        config: configPda,
        ngo: genesisNgoPda,
        ngoPayoutWallet: genesisPayout.publicKey,
        post: post0Pda,
        receipt: receipt0Pda,
        systemProgram: SystemProgram.programId,
      })
      .signers([donor])
      .rpc();

    const afterBalance = await provider.connection.getBalance(
      genesisPayout.publicKey
    );
    expect(afterBalance - beforeBalance).to.equal(0.25 * LAMPORTS_PER_SOL);

    const post0 = await program.account.postAccount.fetch(post0Pda);
    expect(post0.raisedLamports.toNumber()).to.be.gte(
      post0.unlockGoalLamports.toNumber()
    );

    // Direct USDC donation (0% fee)
    const [receipt1Pda] = PublicKey.findProgramAddressSync(
      [Buffer.from("donation"), u64Le(0), u64Le(1)],
      program.programId
    );

    await program.methods
      .donateSpl(new BN(25_000_000), "25 USDC straight to science")
      .accounts({
        donor: donor.publicKey,
        config: configPda,
        ngo: genesisNgoPda,
        mint: usdcMint,
        donorTokenAccount: donorUsdcAta,
        ngoTokenAccount: ngoUsdcAta,
        post: null,
        receipt: receipt1Pda,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([donor])
      .rpc();

    const ngoUsdcAccount = await getAccount(provider.connection, ngoUsdcAta);
    expect(Number(ngoUsdcAccount.amount)).to.equal(25_000_000);
  });

  it("allows permissionless NGO registration + $ONLYMARMS vouch staking & unstaking after cooldown", async () => {
    const [ngo1Pda] = PublicKey.findProgramAddressSync(
      [Buffer.from("ngo"), u64Le(1)],
      program.programId
    );

    await program.methods
      .registerNgo(
        communityNgoPayout.publicKey,
        "Rocky Mountain Pika Watch",
        "Citizen science tracking alpine pikas.",
        "Independent alpine wildlife monitoring collective.",
        "https://pikawatch.example.org",
        "@PikaWatch",
        "https://pikawatch.example.org/.well-known/onlymarms.txt"
      )
      .accounts({
        authority: communityNgoAuth.publicKey,
        config: configPda,
        ngo: ngo1Pda,
        systemProgram: SystemProgram.programId,
      })
      .signers([communityNgoAuth])
      .rpc();

    const [stakePda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("stake"),
        curator.publicKey.toBuffer(),
        Buffer.from([0]), // TARGET_KIND_NGO
        ngo1Pda.toBuffer(),
      ],
      program.programId
    );
    const [stakeVaultPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("stake_vault"), stakePda.toBuffer()],
      program.programId
    );

    // Curator vouches 150,000 $ONLYMARMS
    await program.methods
      .stakeNgoModeration(0, new BN(150_000_000_000))
      .accounts({
        staker: curator.publicKey,
        config: configPda,
        ngo: ngo1Pda,
        onlymarmsMint,
        stakerTokenAccount: curatorOnlyMarmsAta,
        stake: stakePda,
        stakeVault: stakeVaultPda,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([curator])
      .rpc();

    let ngo1 = await program.account.ngoProfile.fetch(ngo1Pda);
    expect(ngo1.vouchStake.toNumber()).to.equal(150_000_000_000);

    // Wait >1s cooldown and unstake
    await new Promise((r) => setTimeout(r, 2000));
    await program.methods
      .unstakeNgoModeration()
      .accounts({
        staker: curator.publicKey,
        config: configPda,
        ngo: ngo1Pda,
        stakerTokenAccount: curatorOnlyMarmsAta,
        stake: stakePda,
        stakeVault: stakeVaultPda,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([curator])
      .rpc();

    ngo1 = await program.account.ngoProfile.fetch(ngo1Pda);
    expect(ngo1.vouchStake.toNumber()).to.equal(0);
  });
});
