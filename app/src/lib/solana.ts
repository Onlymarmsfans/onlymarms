import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";
import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  VersionedTransaction,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferInstruction,
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import idlJson from "../idl/onlymarms.json";
import {
  MEDIA_CHUNK_SIZE,
  ONLYMARMS_MINT,
  PROGRAM_ID,
  RPC_URL,
  USDC_MINT,
} from "./constants";
import { PREVIEW_DATA } from "./demoData";
import { DonationView, NgoTier, NgoView, PlatformData, PostView } from "./types";

export interface MinimalWallet {
  publicKey: PublicKey;
  signTransaction<T extends Transaction | VersionedTransaction>(tx: T): Promise<T>;
  signAllTransactions<T extends Transaction | VersionedTransaction>(
    txs: T[]
  ): Promise<T[]>;
}

const mediaBlobCache = new Map<
  string,
  { dataUrl: string; mimeType: string; sizeBytes: number }
>();

function u64LeBytes(value: number | bigint): Uint8Array {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setBigUint64(0, BigInt(value), true);
  return new Uint8Array(buf);
}

export function getConfigPda(): PublicKey {
  return PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("config")],
    PROGRAM_ID
  )[0];
}

export function getNgoPda(ngoId: number): PublicKey {
  return PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("ngo"), u64LeBytes(ngoId)],
    PROGRAM_ID
  )[0];
}

export function getMediaPda(uploader: PublicKey, mediaId: number): PublicKey {
  return PublicKey.findProgramAddressSync(
    [
      new TextEncoder().encode("media"),
      uploader.toBytes(),
      u64LeBytes(mediaId),
    ],
    PROGRAM_ID
  )[0];
}

export function getPostPda(ngoId: number, postIndex: number): PublicKey {
  return PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("post"), u64LeBytes(ngoId), u64LeBytes(postIndex)],
    PROGRAM_ID
  )[0];
}

export function getDonationPda(ngoId: number, donationIndex: number): PublicKey {
  return PublicKey.findProgramAddressSync(
    [
      new TextEncoder().encode("donation"),
      u64LeBytes(ngoId),
      u64LeBytes(donationIndex),
    ],
    PROGRAM_ID
  )[0];
}

export function getStakePda(
  staker: PublicKey,
  targetKind: 0 | 1,
  targetPubkey: PublicKey
): PublicKey {
  return PublicKey.findProgramAddressSync(
    [
      new TextEncoder().encode("stake"),
      staker.toBytes(),
      new Uint8Array([targetKind]),
      targetPubkey.toBytes(),
    ],
    PROGRAM_ID
  )[0];
}

export function getStakeVaultPda(stakePda: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("stake_vault"), stakePda.toBytes()],
    PROGRAM_ID
  )[0];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createReadOnlyProgram(connection?: Connection): any {
  const conn = connection || new Connection(RPC_URL, "confirmed");
  const dummyWallet: MinimalWallet = {
    publicKey: PublicKey.default,
    signTransaction: async (tx) => tx,
    signAllTransactions: async (txs) => txs,
  };
  const provider = new AnchorProvider(conn, dummyWallet, {
    commitment: "confirmed",
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const idlWithAddr = { ...(idlJson as any), address: PROGRAM_ID.toBase58() };
  return new Program(idlWithAddr, provider);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createWritableProgram(
  connection: Connection,
  wallet: MinimalWallet
): any {
  const provider = new AnchorProvider(connection, wallet, {
    commitment: "confirmed",
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const idlWithAddr = { ...(idlJson as any), address: PROGRAM_ID.toBase58() };
  return new Program(idlWithAddr, provider);
}

function classifyNgoTier(
  isGenesis: boolean,
  vouchStake: number,
  flagStake: number,
  minVouchStake: number
): NgoTier {
  if (isGenesis) return "verified";
  if (flagStake > vouchStake && flagStake > 0) return "quarantined";
  if (vouchStake >= minVouchStake && vouchStake >= flagStake * 2) {
    return "verified";
  }
  return "queue";
}

/**
 * Fetches the entire platform state directly from Solana RPC (zero backend).
 * Falls back cleanly to PREVIEW_DATA if the program hasn't been initialized
 * on the selected RPC cluster yet.
 */
export async function fetchPlatformData(
  connection?: Connection
): Promise<PlatformData> {
  try {
    const program = createReadOnlyProgram(connection);
    const configPda = getConfigPda();
    const config = await program.account.platformConfig.fetchNullable(configPda);

    if (!config) {
      return PREVIEW_DATA;
    }

    const minVouchStake = Number(config.minVouchStake.toString());
    const cooldownSecs = Number(config.cooldownSecs.toString());

    const [rawNgos, rawPosts, rawDonations] = await Promise.all([
      program.account.ngoProfile.all(),
      program.account.postAccount.all(),
      program.account.donationReceipt.all(),
    ]);

    const ngos: NgoView[] = rawNgos
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((entry: any) => {
        const a = entry.account;
        const vouchStake = Number(a.vouchStake.toString());
        const flagStake = Number(a.flagStake.toString());
        return {
          pubkey: entry.publicKey.toBase58(),
          ngoId: Number(a.ngoId.toString()),
          authority: a.authority.toBase58(),
          payoutWallet: a.payoutWallet.toBase58(),
          name: a.name,
          tagline: a.tagline,
          bio: a.bio,
          websiteUrl: a.websiteUrl,
          xHandle: a.xHandle,
          proofUrl: a.proofUrl,
          avatarMedia: a.avatarMedia.toBase58(),
          vouchStake,
          flagStake,
          totalSolLamports: Number(a.totalSolLamports.toString()),
          totalUsdcUnits: Number(a.totalUsdcUnits.toString()),
          totalOnlymarmsUnits: Number(a.totalOnlymarmsUnits.toString()),
          postCount: Number(a.postCount.toString()),
          donationCount: Number(a.donationCount.toString()),
          isGenesis: Boolean(a.isGenesis),
          createdAt: Number(a.createdAt.toString()),
          tier: classifyNgoTier(
            Boolean(a.isGenesis),
            vouchStake,
            flagStake,
            minVouchStake
          ),
        };
      })
      .sort((a: NgoView, b: NgoView) => {
        if (a.isGenesis) return -1;
        if (b.isGenesis) return 1;
        return b.vouchStake - b.flagStake - (a.vouchStake - a.flagStake);
      });

    const ngoById = new Map(ngos.map((n) => [n.ngoId, n]));

    const posts: PostView[] = await Promise.all(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rawPosts.map(async (entry: any) => {
        const a = entry.account;
        const ngoId = Number(a.ngoId.toString());
        const unlockGoalLamports = Number(a.unlockGoalLamports.toString());
        const raisedLamports = Number(a.raisedLamports.toString());
        const flagStake = Number(a.flagStake.toString());
        const parentNgo = ngoById.get(ngoId);
        const mediaPubkey = a.mediaPubkey.toBase58();
        const mediaDecoded = await fetchOnChainMedia(program, a.mediaPubkey);

        return {
          pubkey: entry.publicKey.toBase58(),
          ngoId,
          postIndex: Number(a.postIndex.toString()),
          mediaPubkey,
          teaserTitle: a.teaserTitle,
          caption: a.caption,
          unlockGoalLamports,
          raisedLamports,
          raisedUsdcUnits: Number(a.raisedUsdcUnits.toString()),
          raisedOnlymarmsUnits: Number(a.raisedOnlymarmsUnits.toString()),
          flagStake,
          createdAt: Number(a.createdAt.toString()),
          mediaDataUrl: mediaDecoded?.dataUrl,
          mediaMimeType: mediaDecoded?.mimeType,
          mediaSizeBytes: mediaDecoded?.sizeBytes,
          isUnlocked:
            unlockGoalLamports === 0 || raisedLamports >= unlockGoalLamports,
          isQuarantined:
            flagStake > 0 &&
            flagStake > Math.max(minVouchStake, parentNgo?.vouchStake || 0),
        };
      })
    );

    posts.sort((a, b) => b.createdAt - a.createdAt);

    const donations: DonationView[] = rawDonations
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((entry: any) => {
        const a = entry.account;
        return {
          pubkey: entry.publicKey.toBase58(),
          donor: a.donor.toBase58(),
          ngoId: Number(a.ngoId.toString()),
          donationIndex: Number(a.donationIndex.toString()),
          hasPost: Boolean(a.hasPost),
          postIndex: Number(a.postIndex.toString()),
          tokenKind: a.tokenKind as 0 | 1 | 2,
          amount: Number(a.amount.toString()),
          message: a.message,
          timestamp: Number(a.timestamp.toString()),
        };
      })
      .sort((a: DonationView, b: DonationView) => b.timestamp - a.timestamp);

    return {
      mode: "onchain",
      minVouchStake,
      cooldownSecs,
      totalDonationsCount: Number(config.totalDonationsCount.toString()),
      ngos,
      posts,
      donations,
    };
  } catch {
    return PREVIEW_DATA;
  }
}

export async function fetchOnChainMedia(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  program: any,
  mediaPubkey: PublicKey
): Promise<{ dataUrl: string; mimeType: string; sizeBytes: number } | null> {
  const key = mediaPubkey.toBase58();
  if (key === PublicKey.default.toBase58()) return null;
  if (mediaBlobCache.has(key)) return mediaBlobCache.get(key)!;

  try {
    const media = await program.account.mediaAccount.fetchNullable(mediaPubkey);
    if (!media || !media.data) return null;
    const bytes = new Uint8Array(media.data);
    const mimeType = media.mimeType || "image/webp";
    const blob = new Blob([bytes], { type: mimeType });
    const dataUrl = URL.createObjectURL(blob);
    const result = { dataUrl, mimeType, sizeBytes: bytes.length };
    mediaBlobCache.set(key, result);
    return result;
  } catch {
    return null;
  }
}

export async function uploadMediaOnChain(
  connection: Connection,
  wallet: MinimalWallet,
  bytes: Uint8Array,
  mimeType: string,
  onProgress?: (written: number, total: number, stepLabel: string) => void
): Promise<PublicKey> {
  const program = createWritableProgram(connection, wallet);
  const mediaId = Date.now();
  const mediaPda = getMediaPda(wallet.publicKey, mediaId);

  onProgress?.(0, bytes.length, "Initializing on-chain MediaAccount PDA...");
  await program.methods
    .initMedia(new BN(mediaId), mimeType, bytes.length)
    .accounts({
      uploader: wallet.publicKey,
      media: mediaPda,
      systemProgram: SystemProgram.programId,
    })
    .rpc();

  let offset = 0;
  let chunkIndex = 1;
  const totalChunks = Math.ceil(bytes.length / MEDIA_CHUNK_SIZE);

  while (offset < bytes.length) {
    const slice = bytes.slice(offset, offset + MEDIA_CHUNK_SIZE);
    onProgress?.(
      offset,
      bytes.length,
      `Writing chunk ${chunkIndex}/${totalChunks} to Solana...`
    );
    await program.methods
      .writeMediaChunk(Buffer.from(slice))
      .accounts({
        uploader: wallet.publicKey,
        media: mediaPda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
    offset += slice.length;
    chunkIndex += 1;
  }

  onProgress?.(bytes.length, bytes.length, "Finalizing immutable on-chain media...");
  await program.methods
    .finalizeMedia()
    .accounts({
      uploader: wallet.publicKey,
      media: mediaPda,
    })
    .rpc();

  return mediaPda;
}

export async function registerNgoOnChain(
  connection: Connection,
  wallet: MinimalWallet,
  params: {
    payoutWallet: string;
    name: string;
    tagline: string;
    bio: string;
    websiteUrl: string;
    xHandle: string;
    proofUrl: string;
  }
): Promise<{ signature: string; ngoId: number }> {
  const program = createWritableProgram(connection, wallet);
  const configPda = getConfigPda();
  const config = await program.account.platformConfig.fetch(configPda);
  const nextId = Number(config.ngoCount.toString());
  const ngoPda = getNgoPda(nextId);

  const signature = await program.methods
    .registerNgo(
      new PublicKey(params.payoutWallet),
      params.name,
      params.tagline,
      params.bio,
      params.websiteUrl,
      params.xHandle,
      params.proofUrl
    )
    .accounts({
      authority: wallet.publicKey,
      config: configPda,
      ngo: ngoPda,
      systemProgram: SystemProgram.programId,
    })
    .rpc();

  return { signature, ngoId: nextId };
}

export async function createPostOnChain(
  connection: Connection,
  wallet: MinimalWallet,
  params: {
    ngoId: number;
    mediaPubkey: PublicKey;
    teaserTitle: string;
    caption: string;
    unlockGoalLamports: number;
  }
): Promise<string> {
  const program = createWritableProgram(connection, wallet);
  const ngoPda = getNgoPda(params.ngoId);
  const ngo = await program.account.ngoProfile.fetch(ngoPda);
  const postIndex = Number(ngo.postCount.toString());
  const postPda = getPostPda(params.ngoId, postIndex);

  return program.methods
    .createPost(
      params.teaserTitle,
      params.caption,
      new BN(params.unlockGoalLamports)
    )
    .accounts({
      authority: wallet.publicKey,
      ngo: ngoPda,
      media: params.mediaPubkey,
      post: postPda,
      systemProgram: SystemProgram.programId,
    })
    .rpc();
}

export async function donateOnChain(
  connection: Connection,
  wallet: MinimalWallet,
  params: {
    ngo: NgoView;
    post?: PostView | null;
    tokenKind: "SOL" | "USDC" | "ONLYMARMS";
    amountUi: number;
    message: string;
  }
): Promise<string> {
  const program = createWritableProgram(connection, wallet);
  const configPda = getConfigPda();
  const ngoPda = getNgoPda(params.ngo.ngoId);
  const freshNgo = await program.account.ngoProfile.fetch(ngoPda);
  const receiptPda = getDonationPda(
    params.ngo.ngoId,
    Number(freshNgo.donationCount.toString())
  );
  const postPda = params.post
    ? getPostPda(params.ngo.ngoId, params.post.postIndex)
    : null;

  if (params.tokenKind === "SOL") {
    const lamports = Math.round(params.amountUi * 1_000_000_000);
    return program.methods
      .donateSol(new BN(lamports), params.message)
      .accounts({
        donor: wallet.publicKey,
        config: configPda,
        ngo: ngoPda,
        ngoPayoutWallet: new PublicKey(params.ngo.payoutWallet),
        post: postPda,
        receipt: receiptPda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
  }

  const mint = params.tokenKind === "USDC" ? USDC_MINT : ONLYMARMS_MINT;
  const units = Math.round(params.amountUi * 1_000_000);
  const payoutPubkey = new PublicKey(params.ngo.payoutWallet);
  const donorAta = getAssociatedTokenAddressSync(mint, wallet.publicKey);
  const ngoAta = getAssociatedTokenAddressSync(mint, payoutPubkey, true);

  const createAtaIx = createAssociatedTokenAccountIdempotentInstruction(
    wallet.publicKey,
    ngoAta,
    payoutPubkey,
    mint
  );

  return program.methods
    .donateSpl(new BN(units), params.message)
    .accounts({
      donor: wallet.publicKey,
      config: configPda,
      ngo: ngoPda,
      mint,
      donorTokenAccount: donorAta,
      ngoTokenAccount: ngoAta,
      post: postPda,
      receipt: receiptPda,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .preInstructions([createAtaIx])
    .rpc();
}

/**
 * Direct wallet-to-wallet SOL / USDC / $ONLYMARMS transfer (0% platform cut).
 * Works on Day 1 even if the OnlyMarms Anchor program isn't deployed yet on
 * the selected RPC cluster, sending 100% directly to the NGO's payout wallet.
 */
export async function donateDirectFallback(
  connection: Connection,
  wallet: MinimalWallet,
  params: {
    payoutWallet: string;
    tokenKind: "SOL" | "USDC" | "ONLYMARMS";
    amountUi: number;
  }
): Promise<string> {
  const payoutPubkey = new PublicKey(params.payoutWallet);
  const tx = new Transaction();

  if (params.tokenKind === "SOL") {
    const lamports = Math.round(params.amountUi * 1_000_000_000);
    tx.add(
      SystemProgram.transfer({
        fromPubkey: wallet.publicKey,
        toPubkey: payoutPubkey,
        lamports,
      })
    );
  } else {
    const mint = params.tokenKind === "USDC" ? USDC_MINT : ONLYMARMS_MINT;
    const units = BigInt(Math.round(params.amountUi * 1_000_000));
    const donorAta = getAssociatedTokenAddressSync(mint, wallet.publicKey);
    const ngoAta = getAssociatedTokenAddressSync(mint, payoutPubkey, true);

    tx.add(
      createAssociatedTokenAccountIdempotentInstruction(
        wallet.publicKey,
        ngoAta,
        payoutPubkey,
        mint
      ),
      createTransferInstruction(donorAta, ngoAta, wallet.publicKey, units)
    );
  }

  const { blockhash, lastValidBlockHeight } =
    await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = wallet.publicKey;

  const signed = await wallet.signTransaction(tx);
  const sig = await connection.sendRawTransaction(signed.serialize());
  await connection.confirmTransaction(
    { signature: sig, blockhash, lastValidBlockHeight },
    "confirmed"
  );
  return sig;
}

export interface UserStakeView {
  amountUnits: number;
  direction: 0 | 1;
  unlockAt: number;
}

export async function fetchUserStake(
  connection: Connection,
  staker: PublicKey,
  targetKind: 0 | 1,
  targetPubkey: PublicKey
): Promise<UserStakeView | null> {
  try {
    const program = createReadOnlyProgram(connection);
    const stakePda = getStakePda(staker, targetKind, targetPubkey);
    const stake = await program.account.moderationStake.fetchNullable(stakePda);
    if (!stake) return null;
    return {
      amountUnits: Number(stake.amount.toString()),
      direction: stake.direction as 0 | 1,
      unlockAt: Number(stake.unlockAt.toString()),
    };
  } catch {
    return null;
  }
}

export async function unstakeNgoModerationOnChain(
  connection: Connection,
  wallet: MinimalWallet,
  ngoId: number
): Promise<string> {
  const program = createWritableProgram(connection, wallet);
  const configPda = getConfigPda();
  const ngoPda = getNgoPda(ngoId);
  const stakePda = getStakePda(wallet.publicKey, 0, ngoPda);
  const stakeVaultPda = getStakeVaultPda(stakePda);
  const stakerAta = getAssociatedTokenAddressSync(
    ONLYMARMS_MINT,
    wallet.publicKey
  );

  return program.methods
    .unstakeNgoModeration()
    .accounts({
      staker: wallet.publicKey,
      config: configPda,
      ngo: ngoPda,
      stakerTokenAccount: stakerAta,
      stake: stakePda,
      stakeVault: stakeVaultPda,
      tokenProgram: TOKEN_PROGRAM_ID,
    })
    .rpc();
}

export async function unflagPostOnChain(
  connection: Connection,
  wallet: MinimalWallet,
  ngoId: number,
  postIndex: number
): Promise<string> {
  const program = createWritableProgram(connection, wallet);
  const configPda = getConfigPda();
  const postPda = getPostPda(ngoId, postIndex);
  const stakePda = getStakePda(wallet.publicKey, 1, postPda);
  const stakeVaultPda = getStakeVaultPda(stakePda);
  const stakerAta = getAssociatedTokenAddressSync(
    ONLYMARMS_MINT,
    wallet.publicKey
  );

  return program.methods
    .unflagPost()
    .accounts({
      staker: wallet.publicKey,
      config: configPda,
      post: postPda,
      stakerTokenAccount: stakerAta,
      stake: stakePda,
      stakeVault: stakeVaultPda,
      tokenProgram: TOKEN_PROGRAM_ID,
    })
    .rpc();
}

export async function stakeNgoModerationOnChain(
  connection: Connection,
  wallet: MinimalWallet,
  ngoId: number,
  direction: 0 | 1,
  amountTokens: number
): Promise<string> {
  const program = createWritableProgram(connection, wallet);
  const configPda = getConfigPda();
  const ngoPda = getNgoPda(ngoId);
  const stakePda = getStakePda(wallet.publicKey, 0, ngoPda);
  const stakeVaultPda = getStakeVaultPda(stakePda);
  const stakerAta = getAssociatedTokenAddressSync(
    ONLYMARMS_MINT,
    wallet.publicKey
  );

  return program.methods
    .stakeNgoModeration(direction, new BN(Math.round(amountTokens * 1_000_000)))
    .accounts({
      staker: wallet.publicKey,
      config: configPda,
      ngo: ngoPda,
      onlymarmsMint: ONLYMARMS_MINT,
      stakerTokenAccount: stakerAta,
      stake: stakePda,
      stakeVault: stakeVaultPda,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .rpc();
}

export async function flagPostOnChain(
  connection: Connection,
  wallet: MinimalWallet,
  ngoId: number,
  postIndex: number,
  amountTokens: number
): Promise<string> {
  const program = createWritableProgram(connection, wallet);
  const configPda = getConfigPda();
  const postPda = getPostPda(ngoId, postIndex);
  const stakePda = getStakePda(wallet.publicKey, 1, postPda);
  const stakeVaultPda = getStakeVaultPda(stakePda);
  const stakerAta = getAssociatedTokenAddressSync(
    ONLYMARMS_MINT,
    wallet.publicKey
  );

  return program.methods
    .flagPost(new BN(Math.round(amountTokens * 1_000_000)))
    .accounts({
      staker: wallet.publicKey,
      config: configPda,
      post: postPda,
      onlymarmsMint: ONLYMARMS_MINT,
      stakerTokenAccount: stakerAta,
      stake: stakePda,
      stakeVault: stakeVaultPda,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .rpc();
}
