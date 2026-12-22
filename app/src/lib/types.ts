export type NgoTier = "verified" | "queue" | "quarantined";

export interface NgoView {
  pubkey: string;
  ngoId: number;
  authority: string;
  payoutWallet: string;
  name: string;
  tagline: string;
  bio: string;
  websiteUrl: string;
  xHandle: string;
  proofUrl: string;
  avatarMedia: string;
  avatarDataUrl?: string;
  vouchStake: number; // base units (6 decimals)
  flagStake: number; // base units (6 decimals)
  totalSolLamports: number;
  totalUsdcUnits: number;
  totalOnlymarmsUnits: number;
  postCount: number;
  donationCount: number;
  isGenesis: boolean;
  createdAt: number;
  tier: NgoTier;
}

export interface PostView {
  pubkey: string;
  ngoId: number;
  postIndex: number;
  mediaPubkey: string;
  teaserTitle: string;
  caption: string;
  unlockGoalLamports: number;
  raisedLamports: number;
  raisedUsdcUnits: number;
  raisedOnlymarmsUnits: number;
  flagStake: number;
  createdAt: number;
  mediaDataUrl?: string;
  mediaMimeType?: string;
  mediaSizeBytes?: number;
  isUnlocked: boolean;
  isQuarantined: boolean;
}

export interface DonationView {
  pubkey: string;
  donor: string;
  ngoId: number;
  donationIndex: number;
  hasPost: boolean;
  postIndex: number;
  tokenKind: 0 | 1 | 2; // 0=SOL, 1=USDC, 2=ONLYMARMS
  amount: number;
  message: string;
  timestamp: number;
}

export interface PlatformData {
  mode: "onchain" | "preview";
  minVouchStake: number;
  cooldownSecs: number;
  totalDonationsCount: number;
  ngos: NgoView[];
  posts: PostView[];
  donations: DonationView[];
}
