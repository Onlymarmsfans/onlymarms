import snapshot from "./donateGgSnapshot.json";

export interface DonateGgBeneficiary {
  id: string;
  type: string;
  name: string;
  description: string;
  imageUrl: string | null;
  donateUrl: string;
  websiteUrl: string | null;
  registrationNumber: string | null;
  country: string | null;
}

export interface DonateGgCharityCoin {
  rank: number;
  address: string;
  name: string;
  symbol: string;
  imageUrl: string;
  creatorAddress: string;
  totalUsd: number;
  donationCount: number;
  lastDonationAt: string | null;
  beneficiary: DonateGgBeneficiary | null;
}

export const DONATE_GG_FETCHED_AT: string = snapshot.fetchedAt;
export const DONATE_GG_COINS: DonateGgCharityCoin[] =
  snapshot.coins as DonateGgCharityCoin[];

export function isWildlifeCoin(c: DonateGgCharityCoin): boolean {
  const text = `${c.name} ${c.beneficiary?.name || ""} ${
    c.beneficiary?.description || ""
  }`.toLowerCase();
  return (
    text.includes("wildlife") ||
    text.includes("animal") ||
    text.includes("zoo") ||
    text.includes("hippo") ||
    text.includes("fox") ||
    text.includes("refuge") ||
    text.includes("sanctuary") ||
    text.includes("conservation") ||
    text.includes("dog") ||
    text.includes("cat") ||
    text.includes("seal") ||
    text.includes("whale") ||
    text.includes("ocean") ||
    text.includes("bird") ||
    text.includes("pet")
  );
}

export function isScienceOrMedicalCoin(c: DonateGgCharityCoin): boolean {
  const text = `${c.name} ${c.beneficiary?.name || ""} ${
    c.beneficiary?.description || ""
  }`.toLowerCase();
  return (
    text.includes("research") ||
    text.includes("cancer") ||
    text.includes("medical") ||
    text.includes("hospital") ||
    text.includes("science") ||
    text.includes("foundation") ||
    text.includes("health") ||
    text.includes("children") ||
    text.includes("wish")
  );
}

export const WILDLIFE_CHARITY_COINS = DONATE_GG_COINS.filter(isWildlifeCoin);
