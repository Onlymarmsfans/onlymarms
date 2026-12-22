"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useConnection } from "@solana/wallet-adapter-react";
import {
  BadgeCheck,
  Clock,
  ExternalLink,
  Shield,
  Flag,
  Heart,
  Sparkles,
  Search,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { DonateModal } from "@/components/DonateModal";
import { CurateModal } from "@/components/CurateModal";
import { fetchPlatformData } from "@/lib/solana";
import { PREVIEW_DATA } from "@/lib/demoData";
import { DONATE_GG_COINS } from "@/lib/charityCoins";
import { formatSol, formatUnits } from "@/lib/constants";
import { NgoView, PlatformData } from "@/lib/types";

type DirectoryTab = "charity-coins" | "verified" | "queue";

export default function NgosDirectoryPage() {
  const { connection } = useConnection();
  const [data, setData] = useState<PlatformData>(PREVIEW_DATA);
  const [tab, setTab] = useState<DirectoryTab>("charity-coins");
  const [query, setQuery] = useState("");
  const [donateNgo, setDonateNgo] = useState<NgoView | null>(null);
  const [curateTarget, setCurateTarget] = useState<{
    ngo: NgoView;
    direction: 0 | 1;
  } | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetchPlatformData(connection);
    setData(res);
  }, [connection]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const normalizedQ = query.trim().toLowerCase();
  const filteredCoins = normalizedQ
    ? DONATE_GG_COINS.filter((c) =>
        `${c.name} ${c.symbol} ${c.beneficiary?.name || ""} ${
          c.beneficiary?.description || ""
        }`
          .toLowerCase()
          .includes(normalizedQ)
      )
    : DONATE_GG_COINS;

  const verifiedNgos = data.ngos
    .filter((n) => n.tier === "verified")
    .filter((n) =>
      normalizedQ
        ? `${n.name} ${n.tagline} ${n.bio}`.toLowerCase().includes(normalizedQ)
        : true
    );
  const queueNgos = data.ngos
    .filter((n) => n.tier === "queue")
    .filter((n) =>
      normalizedQ
        ? `${n.name} ${n.tagline} ${n.bio}`.toLowerCase().includes(normalizedQ)
        : true
    );

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FB]">
      <Navbar mode={data.mode} />

      <main className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-8 flex-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-marm-ink">
              Verified Charities &amp; Pump.fun Charity Coins
            </h1>
            <p className="text-sm text-marm-slate mt-1">
              Real nonprofits verified through Donate.gg and direct on-chain
              science labs. 100% goes straight to the cause.
            </p>
          </div>
          <Link
            href="/join"
            className="shrink-0 px-5 py-2.5 rounded-full bg-marm-blue hover:bg-marm-blueDark text-white text-sm font-semibold transition-colors"
          >
            + Join as an NGO
          </Link>
        </div>

        {/* Tabs & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setTab("charity-coins")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
                tab === "charity-coins"
                  ? "bg-marm-blue text-white border-marm-blue"
                  : "bg-white text-marm-slate border-marm-border hover:border-marm-blue"
              }`}
            >
              <Sparkles className="w-4 h-4" />
              Pump.fun Charity Coins ({filteredCoins.length})
            </button>
            <button
              onClick={() => setTab("verified")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
                tab === "verified"
                  ? "bg-marm-blue text-white border-marm-blue"
                  : "bg-white text-marm-slate border-marm-border hover:border-marm-blue"
              }`}
            >
              <BadgeCheck className="w-4 h-4" />
              Direct Creators ({verifiedNgos.length})
            </button>
            <button
              onClick={() => setTab("queue")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
                tab === "queue"
                  ? "bg-amber-500 text-white border-amber-500"
                  : "bg-white text-marm-slate border-marm-border hover:border-amber-400"
              }`}
            >
              <Clock className="w-4 h-4" />
              Community Queue ({queueNgos.length})
            </button>
          </div>

          <div className="relative sm:w-64">
            <Search className="w-4 h-4 text-marm-slate absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search wildlife, fox, hippo..."
              className="w-full pl-9 pr-3.5 py-2 rounded-full bg-white border border-marm-border text-sm focus:outline-none focus:border-marm-blue"
            />
          </div>
        </div>

        {/* Pump.fun Charity Coins Tab (Real Donate.gg Data) */}
        {tab === "charity-coins" && (
          <div className="grid md:grid-cols-2 gap-6">
            {filteredCoins.map((coin) => (
              <div
                key={coin.address}
                className="bg-white border border-marm-border rounded-2xl overflow-hidden shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-40 bg-gray-100 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coin.imageUrl}
                      alt={coin.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-emerald-500 text-white text-xs font-bold shadow">
                      ${coin.totalUsd.toLocaleString()} raised
                    </div>
                    <div className="absolute bottom-3 left-4 right-4 text-white">
                      <div className="flex items-center gap-1.5">
                        <span className="text-lg font-bold truncate">
                          {coin.beneficiary?.name || coin.name}
                        </span>
                        <BadgeCheck className="w-5 h-5 text-marm-blue fill-white shrink-0" />
                      </div>
                      <p className="text-xs text-white/85">
                        #{coin.rank} Charity Coin · ${coin.symbol}
                        {coin.beneficiary?.registrationNumber
                          ? ` · EIN ${coin.beneficiary.registrationNumber}`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <div className="p-5">
                    <p className="text-sm text-marm-slate leading-relaxed line-clamp-3">
                      {coin.beneficiary?.description ||
                        `${coin.name} ($${coin.symbol}) routes Pump.fun trading creator fees directly to this verified nonprofit via Donate.gg.`}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-marm-border flex flex-wrap items-center gap-2">
                  {coin.beneficiary?.donateUrl && (
                    <a
                      href={coin.beneficiary.donateUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-marm-blue hover:bg-marm-blueDark text-white text-xs font-semibold transition-colors"
                    >
                      <Heart className="w-3.5 h-3.5" />
                      Donate Direct
                    </a>
                  )}
                  <a
                    href={`https://pump.fun/coin/${coin.address}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full border border-marm-border hover:border-marm-blue text-xs font-semibold text-marm-ink hover:text-marm-blue transition-colors"
                  >
                    ${coin.symbol} <ExternalLink className="w-3 h-3" />
                  </a>
                  {coin.beneficiary?.websiteUrl && (
                    <a
                      href={coin.beneficiary.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-auto text-xs text-marm-slate hover:text-marm-blue inline-flex items-center gap-1"
                    >
                      Website <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Direct Creators / Community Queue Tabs */}
        {tab !== "charity-coins" && (
          <>
            {(tab === "verified" ? verifiedNgos : queueNgos).length === 0 ? (
              <div className="p-12 text-center bg-white border border-marm-border rounded-2xl text-marm-slate text-sm">
                No organizations in this queue yet.{" "}
                <Link href="/join" className="text-marm-blue font-semibold hover:underline">
                  Register an NGO →
                </Link>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-6">
                {(tab === "verified" ? verifiedNgos : queueNgos).map((ngo) => (
                  <div
                    key={ngo.pubkey}
                    className="bg-white border border-marm-border rounded-2xl overflow-hidden shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <Link
                        href={`/ngo?id=${ngo.ngoId}`}
                        className="block relative h-40 bg-sky-100 overflow-hidden"
                      >
                        {ngo.avatarDataUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={ngo.avatarDataUrl}
                            alt={ngo.name}
                            className="w-full h-full object-cover"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                        <div className="absolute bottom-3 left-4 right-4 text-white">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xl font-bold truncate">
                              {ngo.name}
                            </span>
                            {ngo.tier === "verified" && (
                              <BadgeCheck className="w-5 h-5 text-marm-blue fill-white shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-white/85">{ngo.xHandle}</p>
                        </div>
                      </Link>

                      <div className="p-5">
                        <p className="text-sm text-marm-slate leading-relaxed mb-4">
                          {ngo.bio || ngo.tagline}
                        </p>

                        <div className="flex items-center gap-4 text-xs font-medium">
                          {ngo.totalSolLamports > 0 && (
                            <span className="text-marm-ink">
                              <strong>
                                {formatSol(ngo.totalSolLamports)} SOL
                              </strong>{" "}
                              raised
                            </span>
                          )}
                          {ngo.totalUsdcUnits > 0 && (
                            <span className="text-marm-ink">
                              <strong>
                                ${formatUnits(ngo.totalUsdcUnits, 6)}
                              </strong>{" "}
                              USDC
                            </span>
                          )}
                          {ngo.proofUrl && (
                            <a
                              href={ngo.proofUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="ml-auto inline-flex items-center gap-1 text-marm-blue hover:underline"
                            >
                              Verify link <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="px-5 py-3.5 border-t border-marm-border flex items-center gap-2">
                      <button
                        onClick={() => setDonateNgo(ngo)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-marm-blue hover:bg-marm-blueDark text-white text-xs font-semibold transition-colors"
                      >
                        <Heart className="w-3.5 h-3.5" />
                        Support
                      </button>
                      <button
                        onClick={() => setCurateTarget({ ngo, direction: 0 })}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-full border border-marm-border hover:border-emerald-400 hover:text-emerald-700 text-xs font-medium text-marm-slate transition-colors"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        Vouch
                      </button>
                      <button
                        onClick={() => setCurateTarget({ ngo, direction: 1 })}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-full border border-marm-border hover:border-rose-400 hover:text-rose-600 text-xs font-medium text-marm-slate transition-colors"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        Report
                      </button>
                      <Link
                        href={`/ngo?id=${ngo.ngoId}`}
                        className="ml-auto text-xs font-semibold text-marm-blue hover:underline"
                      >
                        Profile →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {donateNgo && (
        <DonateModal
          ngo={donateNgo}
          mode={data.mode}
          onClose={() => setDonateNgo(null)}
          onSuccess={loadData}
        />
      )}

      {curateTarget && (
        <CurateModal
          ngo={curateTarget.ngo}
          defaultDirection={curateTarget.direction}
          mode={data.mode}
          onClose={() => setCurateTarget(null)}
          onSuccess={loadData}
        />
      )}
    </div>
  );
}
