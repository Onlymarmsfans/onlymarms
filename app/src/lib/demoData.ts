import { MARMOT_LAB_PAYOUT } from "./constants";
import { PlatformData } from "./types";

/**
 * Genesis real-world creator data (Marmot Research Project / M.A.D. Lab)
 * used before on-chain accounts are initialized on the selected RPC cluster.
 * Zero fictional NGOs — all additional verified charities are loaded from
 * real Donate.gg / Pump.fun Charity Coins data.
 */
export const PREVIEW_DATA: PlatformData = {
  mode: "preview",
  minVouchStake: 100_000_000_000,
  cooldownSecs: 86_400,
  totalDonationsCount: 0,
  ngos: [
    {
      pubkey: "GenesisNgo0MarmotResearchProject1111111111111",
      ngoId: 0,
      authority: MARMOT_LAB_PAYOUT,
      payoutWallet: MARMOT_LAB_PAYOUT,
      name: "Marmot Research Project",
      tagline: "64 years of wild marmots in Colorado. 100% goes to science.",
      bio: "Real field researchers tracking yellow-bellied marmots in the Rocky Mountains since 1962 (RMBL). Led by Prof. Julien Martin & Dr. Daniel Blumstein — $150,000+ raised via $ONLYMARMS.",
      websiteUrl: "https://juliengamartin.github.io/",
      xHandle: "@OnlyMarmsRMBL",
      proofUrl: "https://x.com/PrJulienMartin/status/2083601082844860869",
      avatarMedia: "MediaMarmotAvatar111111111111111111111111111",
      avatarDataUrl: "/images/marmot-banner.jpg",
      vouchStake: 0,
      flagStake: 0,
      totalSolLamports: 0,
      totalUsdcUnits: 0,
      totalOnlymarmsUnits: 0,
      postCount: 2,
      donationCount: 0,
      isGenesis: true,
      createdAt: Math.floor(Date.now() / 1000) - 86400 * 14,
      tier: "verified",
    },
  ],
  posts: [
    {
      pubkey: "Post0MarmotSunbathe1111111111111111111111111",
      ngoId: 0,
      postIndex: 0,
      mediaPubkey: "MediaMarmotSunbathe111111111111111111111111",
      teaserTitle:
        "Just woke up from 8 months of hibernation. Feeling cute, might whistle at a hawk later.",
      caption:
        "Sunbathing completely exposed on a warm granite boulder in Gothic, Colorado. 100% of direct tips go straight to Prof. Julien Martin's M.A.D. Lab wallet.",
      unlockGoalLamports: 0,
      raisedLamports: 0,
      raisedUsdcUnits: 0,
      raisedOnlymarmsUnits: 0,
      flagStake: 0,
      createdAt: Math.floor(Date.now() / 1000) - 3600 * 5,
      mediaDataUrl: "/images/marmot-sunbathe.jpg",
      mediaMimeType: "image/jpeg",
      mediaSizeBytes: 21400,
      isUnlocked: true,
      isQuarantined: false,
    },
    {
      pubkey: "Post1MarmotBurrow111111111111111111111111111",
      ngoId: 0,
      postIndex: 1,
      mediaPubkey: "MediaMarmotBurrow11111111111111111111111111",
      teaserTitle: "After-hours alpine lookout (18+ months old)",
      caption:
        "Community unlock goal: hit 2 SOL together to unblur this shot for everyone. Every cent goes straight to the Marmot Research Project.",
      unlockGoalLamports: 2_000_000_000,
      raisedLamports: 0,
      raisedUsdcUnits: 0,
      raisedOnlymarmsUnits: 0,
      flagStake: 0,
      createdAt: Math.floor(Date.now() / 1000) - 3600 * 2,
      mediaDataUrl: "/images/marmot-burrow.jpg",
      mediaMimeType: "image/jpeg",
      mediaSizeBytes: 19800,
      isUnlocked: false,
      isQuarantined: false,
    },
  ],
  donations: [],
};
