"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useConnection } from "@solana/wallet-adapter-react";
import {
  BadgeCheck,
  Heart,
  ArrowRight,
  ExternalLink,
  Copy,
  Check,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { PostCard } from "@/components/PostCard";
import { DonateModal } from "@/components/DonateModal";
import { CurateModal } from "@/components/CurateModal";
import { fetchPlatformData } from "@/lib/solana";
import { PREVIEW_DATA } from "@/lib/demoData";
import { ONLYMARMS_MINT, shortenAddress } from "@/lib/constants";
import {
  DONATE_GG_COINS,
  isScienceOrMedicalCoin,
  isWildlifeCoin,
} from "@/lib/charityCoins";
import { NgoView, PlatformData, PostView } from "@/lib/types";

type FeedFilter = "all" | "marmots" | "wildlife" | "science";

export default function HomePage() {
  const { connection } = useConnection();
  const [data, setData] = useState<PlatformData>(PREVIEW_DATA);
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [copiedCa, setCopiedCa] = useState(false);
  const [donateTarget, setDonateTarget] = useState<{
    ngo: NgoView;
    post?: PostView | null;
  } | null>(null);
  const [flagPostTarget, setFlagPostTarget] = useState<PostView | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetchPlatformData(connection);
    setData(res);
  }, [connection]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const ngoById = new Map(data.ngos.map((n) => [n.ngoId, n]));
  const genesisNgo = data.ngos.find((n) => n.isGenesis) || data.ngos[0];
  const visiblePosts = data.posts.filter((p) => !p.isQuarantined);
  const caString = ONLYMARMS_MINT.toBase58();

  const handleCopyCa = () => {
    navigator.clipboard?.writeText(caString);
    setCopiedCa(true);
    setTimeout(() => setCopiedCa(false), 1800);
  };

  const filteredCoins =
    filter === "marmots"
      ? []
      : filter === "wildlife"
      ? DONATE_GG_COINS.filter(isWildlifeCoin)
      : filter === "science"
      ? DONATE_GG_COINS.filter(isScienceOrMedicalCoin)
      : DONATE_GG_COINS;

  const showMarmotPosts =
    filter === "all" || filter === "marmots" || filter === "wildlife";

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FB]">
      <Navbar mode={data.mode} />

      <main className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 grid lg:grid-cols-12 gap-6 flex-1">
        {/* Main Visual Feed */}
        <div className="lg:col-span-7 space-y-5">
          {/* Clean Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                {
                  id: "all",
                  label: `All (${visiblePosts.length + DONATE_GG_COINS.length})`,
                },
                { id: "marmots", label: "Marmots" },
                { id: "wildlife", label: "Wildlife & Animals" },
                { id: "science", label: "Science & Medical" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => setFilter(item.id)}
                className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  filter === item.id
                    ? "bg-marm-blue text-white border-marm-blue"
                    : "bg-white text-marm-slate border-marm-border hover:border-marm-blue"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {showMarmotPosts &&
            visiblePosts.map((post) => (
              <PostCard
                key={post.pubkey}
                post={post}
                ngo={ngoById.get(post.ngoId)}
                onDonate={(ngo, p) => setDonateTarget({ ngo, post: p })}
                onFlagPost={(p) => setFlagPostTarget(p)}
              />
            ))}

          {/* Verified Pump.fun Charity Coins */}
          {filteredCoins.map((coin) => (
            <article
              key={coin.address}
              className="bg-white border border-marm-border rounded-2xl overflow-hidden shadow-sm"
            >
              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full overflow-hidden bg-sky-50 border border-marm-border shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coin.imageUrl}
                      alt={coin.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="font-semibold text-[15px] text-marm-ink truncate">
                        {coin.beneficiary?.name || coin.name}
                      </span>
                      <BadgeCheck className="w-4 h-4 text-marm-blue shrink-0 fill-marm-blue/10" />
                    </div>
                    <p className="text-xs text-marm-slate truncate">
                      Verified via Donate.gg · Funded by{" "}
                      <span className="font-semibold text-marm-ink">
                        ${coin.symbol}
                      </span>
                    </p>
                  </div>
                </div>

                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold shrink-0">
                  ${coin.totalUsd.toLocaleString()} raised
                </span>
              </div>

              {coin.beneficiary?.description && (
                <div className="px-4 pb-3">
                  <p className="text-sm text-marm-slate leading-relaxed line-clamp-2">
                    {coin.beneficiary.description}
                  </p>
                </div>
              )}

              {/* Uncropped square-friendly visual frame with blurred ambient backdrop */}
              <div className="relative bg-gray-900 aspect-[16/10] overflow-hidden flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coin.imageUrl}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover blur-2xl scale-125 opacity-45"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coin.imageUrl}
                  alt={coin.name}
                  className="relative z-10 max-h-full max-w-full object-contain shadow-2xl"
                />
                <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur text-white text-xs font-semibold">
                  Pump.fun Charity Coin #{coin.rank}
                </div>
              </div>

              <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-t border-marm-border/60">
                <div className="flex items-center gap-2">
                  {coin.beneficiary?.donateUrl && (
                    <a
                      href={coin.beneficiary.donateUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-marm-blue hover:bg-marm-blueDark text-white text-xs font-semibold transition-colors"
                    >
                      <Heart className="w-3.5 h-3.5" />
                      Donate Direct
                    </a>
                  )}
                  <a
                    href={`https://pump.fun/coin/${coin.address}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-marm-border hover:border-marm-blue text-xs font-semibold text-marm-ink hover:text-marm-blue transition-colors"
                  >
                    ${coin.symbol} on Pump.fun
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <span className="text-xs text-marm-slate">
                  {coin.donationCount} verified payouts
                </span>
              </div>
            </article>
          ))}
        </div>

        {/* Right Sticky Sidebar */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="lg:sticky lg:top-20 space-y-5">
            {/* Compact Pitch + $ONLYMARMS Pill */}
            <div className="bg-white border border-marm-border rounded-2xl p-5 space-y-3">
              <div>
                <h1 className="text-lg font-bold text-marm-ink mb-1">
                  OnlyFans for wildlife &amp; charity causes.
                </h1>
                <p className="text-sm text-marm-slate leading-relaxed">
                  Born from <strong className="text-marm-ink">$ONLYMARMS</strong>.
                  Support verified wildlife labs &amp; Pump.fun Charity Coins —{" "}
                  <strong className="text-marm-ink">
                    100% goes straight to the cause.
                  </strong>
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <a
                  href={`https://jup.ag/tokens/${caString}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 text-center py-2 rounded-full bg-marm-blue hover:bg-marm-blueDark text-white text-xs font-semibold transition-colors"
                >
                  Buy $ONLYMARMS
                </a>
                <button
                  onClick={handleCopyCa}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-marm-border hover:border-marm-blue text-xs font-mono text-marm-slate hover:text-marm-ink transition-colors"
                  title={caString}
                >
                  {copiedCa ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      {shortenAddress(caString, 4)}
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Genesis Creator #0 */}
            {genesisNgo && (
              <div className="bg-white border border-marm-border rounded-2xl overflow-hidden shadow-sm">
                <Link
                  href="/ngo?id=0"
                  className="block relative h-32 bg-sky-100 overflow-hidden"
                >
                  {genesisNgo.avatarDataUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={genesisNgo.avatarDataUrl}
                      alt={genesisNgo.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <div className="flex items-center gap-1">
                      <span className="font-bold text-base truncate">
                        {genesisNgo.name}
                      </span>
                      <BadgeCheck className="w-4 h-4 text-marm-blue fill-white shrink-0" />
                    </div>
                    <p className="text-xs text-white/85 truncate">
                      $150,000+ raised via $ONLYMARMS
                    </p>
                  </div>
                </Link>

                <div className="p-3.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-marm-slate">
                    Official Lab Wallet
                  </span>
                  <button
                    onClick={() => setDonateTarget({ ngo: genesisNgo })}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-marm-blue hover:bg-marm-blueDark text-white text-xs font-semibold transition-colors"
                  >
                    <Heart className="w-3.5 h-3.5" />
                    Support
                  </button>
                </div>
              </div>
            )}

            {/* Top Verified Pump.fun Charity Coins */}
            <div className="bg-white border border-marm-border rounded-2xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-marm-slate">
                  Top Pump.fun Charity Coins
                </h2>
                <Link
                  href="/ngos"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-marm-blue hover:underline"
                >
                  All {DONATE_GG_COINS.length}{" "}
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="space-y-2.5">
                {DONATE_GG_COINS.slice(0, 6).map((coin) => (
                  <a
                    key={coin.address}
                    href={
                      coin.beneficiary?.donateUrl ||
                      `https://pump.fun/coin/${coin.address}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3 p-2 -mx-2 rounded-xl hover:bg-[#F7F9FB] transition-colors"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coin.imageUrl}
                      alt={coin.name}
                      className="w-10 h-10 rounded-full object-cover border border-marm-border shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <span className="text-sm font-semibold text-marm-ink truncate">
                          {coin.beneficiary?.name || coin.name}
                        </span>
                        <BadgeCheck className="w-3.5 h-3.5 text-marm-blue shrink-0" />
                      </div>
                      <p className="text-xs text-marm-slate truncate">
                        ${coin.symbol} · {coin.donationCount} donations
                      </p>
                    </div>
                    <span className="text-xs font-bold text-emerald-700 shrink-0">
                      ${Math.round(coin.totalUsd / 1000)}K
                    </span>
                  </a>
                ))}
              </div>
            </div>

            <div className="px-1 text-[11px] text-marm-slate flex flex-wrap gap-x-3 gap-y-1">
              <span>Not affiliated with OnlyFans</span>
              <span>·</span>
              <a
                href="https://x.com/onlymarmsfans"
                target="_blank"
                rel="noreferrer"
                className="hover:text-marm-blue hover:underline"
              >
                @onlymarmsfans
              </a>
              <span>·</span>
              <a
                href="https://github.com/onlymarmsfans"
                target="_blank"
                rel="noreferrer"
                className="hover:text-marm-blue hover:underline"
              >
                Open Source
              </a>
              <span>·</span>
              <Link href="/join" className="text-marm-blue hover:underline">
                List your NGO
              </Link>
            </div>
          </div>
        </aside>
      </main>

      {donateTarget && (
        <DonateModal
          ngo={donateTarget.ngo}
          post={donateTarget.post}
          mode={data.mode}
          onClose={() => setDonateTarget(null)}
          onSuccess={loadData}
        />
      )}

      {flagPostTarget && (
        <CurateModal
          post={flagPostTarget}
          defaultDirection={1}
          mode={data.mode}
          onClose={() => setFlagPostTarget(null)}
          onSuccess={loadData}
        />
      )}
    </div>
  );
}
