import { PublicKey } from "@solana/web3.js";

export const PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_PROGRAM_ID ||
    "71LrA6BKzFXZFLXScMT6c6BunmEKdVFLdwxWW84D29fi"
);

export const RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL || "https://api.devnet.solana.com";

export const CLUSTER_LABEL =
  process.env.NEXT_PUBLIC_CLUSTER_LABEL ||
  (RPC_URL.includes("mainnet") ? "Mainnet-Beta" : "Devnet");

export const ONLYMARMS_MINT = new PublicKey(
  process.env.NEXT_PUBLIC_ONLYMARMS_MINT ||
    "HBrfYZgeLKdSvBBGnGkvAK4563pq8oBGpgNFAaespump"
);

export const USDC_MINT = new PublicKey(
  process.env.NEXT_PUBLIC_USDC_MINT ||
    "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
);

export const MARMOT_LAB_PAYOUT =
  "3VTgiXD9GhEtdKGxU19WP4TgwxbVTbQ8imSAR4yc9gaF";

export const MEDIA_CHUNK_SIZE = 820; // Safe payload size per Solana tx (< 1232 byte limit)
export const MAX_MEDIA_BYTES = 102_400; // 100 KB on-chain cap
export const MEDIA_HEADER_BYTES = 100;

/**
 * Approximate Solana rent-exempt balance in SOL for a MediaAccount PDA.
 * Formula: (128 + account_data_bytes) * 6960 lamports / 1e9
 */
export function estimateMediaRentSol(imageBytes: number): number {
  const totalBytes = 128 + MEDIA_HEADER_BYTES + imageBytes;
  return (totalBytes * 6960) / 1_000_000_000;
}

export function estimateChunkCount(imageBytes: number): number {
  return Math.max(1, Math.ceil(imageBytes / MEDIA_CHUNK_SIZE));
}

export function formatSol(lamports: number): string {
  const sol = lamports / 1_000_000_000;
  if (sol === 0) return "0";
  if (sol < 0.01) return sol.toFixed(4);
  return sol.toFixed(2);
}

export function formatUnits(units: number, decimals = 6): string {
  const val = units / Math.pow(10, decimals);
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  return val.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function shortenAddress(addr: string, chars = 4): string {
  if (!addr || addr.length < chars * 2 + 2) return addr;
  return `${addr.slice(0, chars)}…${addr.slice(-chars)}`;
}
