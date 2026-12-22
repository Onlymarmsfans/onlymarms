"use client";

import React, { Suspense, useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  BadgeCheck,
  ExternalLink,
  Heart,
  Shield,
  Upload,
  Trophy,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { PostCard } from "@/components/PostCard";
import { DonateModal } from "@/components/DonateModal";
import { CurateModal } from "@/components/CurateModal";
import {
  createPostOnChain,
  fetchPlatformData,
  uploadMediaOnChain,
} from "@/lib/solana";
import {
  compressImageForSolana,
  CompressedImageResult,
} from "@/lib/imageCompressor";
import { formatSol, formatUnits, shortenAddress } from "@/lib/constants";
import { PREVIEW_DATA } from "@/lib/demoData";
import { NgoView, PlatformData, PostView } from "@/lib/types";

function NgoProfileContent() {
  const searchParams = useSearchParams();
  const ngoIdParam = Number(searchParams.get("id") ?? "0");
  const { connection } = useConnection();
  const wallet = useWallet();

  const [data, setData] = useState<PlatformData>(PREVIEW_DATA);
  const [donateTarget, setDonateTarget] = useState<{
    ngo: NgoView;
    post?: PostView | null;
  } | null>(null);
  const [curateTarget, setCurateTarget] = useState<{
    ngo?: NgoView | null;
    post?: PostView | null;
    direction: 0 | 1;
  } | null>(null);

  const [compressed, setCompressed] = useState<CompressedImageResult | null>(
    null
  );
  const [teaserTitle, setTeaserTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [unlockGoalSol, setUnlockGoalSol] = useState("0");
  const [publishing, setPublishing] = useState(false);
  const [publishProgress, setPublishProgress] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetchPlatformData(connection);
    setData(res);
  }, [connection]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const ngo = data.ngos.find((n) => n.ngoId === ngoIdParam) || data.ngos[0];
  const ngoPosts = data.posts.filter((p) => p.ngoId === ngo?.ngoId);
  const ngoDonations = data.donations.filter((d) => d.ngoId === ngo?.ngoId);

  const isAuthority =
    wallet.publicKey && ngo && wallet.publicKey.toBase58() === ngo.authority;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPublishError(null);
    try {
      const res = await compressImageForSolana(file, 22, 640);
      setCompressed(res);
    } catch (err: unknown) {
      setPublishError(
        err instanceof Error ? err.message : "Failed to prepare photo."
      );
    }
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ngo || !compressed) return;
    setPublishError(null);
    setPublishProgress(null);

    if (data.mode === "preview") {
      setPublishProgress("Preview Mode: Photo ready to publish once live.");
      return;
    }

    if (
      !wallet.publicKey ||
      !wallet.signTransaction ||
      !wallet.signAllTransactions
    ) {
      setPublishError("Connect the creator wallet first.");
      return;
    }

    try {
      setPublishing(true);
      const minimalWallet = {
        publicKey: wallet.publicKey,
        signTransaction: wallet.signTransaction,
        signAllTransactions: wallet.signAllTransactions,
      };
      const mediaPubkey = await uploadMediaOnChain(
        connection,
        minimalWallet,
        compressed.bytes,
        compressed.mimeType,
        (_w, _t, label) => setPublishProgress(label)
      );
      await createPostOnChain(connection, minimalWallet, {
        ngoId: ngo.ngoId,
        mediaPubkey,
        teaserTitle: teaserTitle.trim(),
        caption: caption.trim(),
        unlockGoalLamports: Math.round(
          Math.max(0, parseFloat(unlockGoalSol || "0")) * 1_000_000_000
        ),
      });
      setPublishProgress("Published!");
      setTeaserTitle("");
      setCaption("");
      setCompressed(null);
      await loadData();
    } catch (err: unknown) {
      setPublishError(err instanceof Error ? err.message : "Publish failed.");
    } finally {
      setPublishing(false);
    }
  };

  if (!ngo) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F7F9FB]">
        <Navbar mode={data.mode} />
        <main className="max-w-4xl mx-auto px-4 py-16 text-center">
          <h1 className="text-2xl font-bold mb-2">Creator Not Found</h1>
          <Link href="/ngos" className="text-marm-blue text-sm hover:underline">
            ← Explore NGOs
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FB]">
      <Navbar mode={data.mode} />

      {/* Cover Photo Header */}
      <section className="bg-white border-b border-marm-border">
        <div className="max-w-5xl mx-auto">
          <div className="relative h-52 sm:h-64 bg-sky-100 overflow-hidden">
            {ngo.avatarDataUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={ngo.avatarDataUrl}
                alt={ngo.name}
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          </div>

          <div className="px-4 sm:px-6 pb-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 relative z-10 mb-4">
              <div className="w-24 h-24 rounded-full border-4 border-white overflow-hidden bg-sky-100 shadow-md shrink-0">
                {ngo.avatarDataUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={ngo.avatarDataUrl}
                    alt={ngo.name}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setDonateTarget({ ngo })}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-marm-blue hover:bg-marm-blueDark text-white text-sm font-semibold shadow-sm transition-colors"
                >
                  <Heart className="w-4 h-4" />
                  Support (0% Fee)
                </button>
                <button
                  onClick={() => setCurateTarget({ ngo, direction: 0 })}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-marm-border bg-white hover:border-marm-blue text-sm font-semibold text-marm-ink transition-colors"
                >
                  <Shield className="w-4 h-4 text-emerald-600" />
                  Vouch
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-marm-ink">
                {ngo.name}
              </h1>
              {ngo.tier === "verified" && (
                <BadgeCheck className="w-6 h-6 text-marm-blue fill-marm-blue/10" />
              )}
            </div>
            <p className="text-sm text-marm-slate mt-0.5">{ngo.xHandle}</p>
            <p className="text-sm text-marm-ink max-w-2xl mt-3 leading-relaxed">
              {ngo.bio}
            </p>

            <div className="flex flex-wrap items-center gap-4 mt-4 text-xs font-medium text-marm-slate">
              {ngo.websiteUrl && (
                <a
                  href={ngo.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-marm-blue hover:underline"
                >
                  Official Website <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {ngo.proofUrl && (
                <a
                  href={ngo.proofUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                >
                  Verified Identity Proof <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-8 grid lg:grid-cols-12 gap-6 flex-1">
        <div className="lg:col-span-7 space-y-5">
          {isAuthority && (
            <form
              onSubmit={handlePublishPost}
              className="bg-white border border-marm-border rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-center gap-2 font-bold text-marm-ink">
                <Upload className="w-4 h-4 text-marm-blue" />
                New Post
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="block w-full text-xs text-marm-slate file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-marm-blue file:text-white"
              />
              <input
                type="text"
                maxLength={96}
                required
                placeholder="Caption / title..."
                value={teaserTitle}
                onChange={(e) => setTeaserTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-marm-border text-sm"
              />
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  maxLength={280}
                  placeholder="Optional details..."
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-marm-border text-sm"
                />
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  placeholder="Unlock goal (SOL, 0 = free)"
                  value={unlockGoalSol}
                  onChange={(e) => setUnlockGoalSol(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-marm-border text-sm"
                />
              </div>
              {publishError && (
                <p className="text-xs text-rose-600">{publishError}</p>
              )}
              {publishProgress && (
                <p className="text-xs text-marm-blue">{publishProgress}</p>
              )}
              <button
                type="submit"
                disabled={publishing || !compressed}
                className="px-5 py-2 rounded-full bg-marm-blue hover:bg-marm-blueDark disabled:opacity-50 text-white text-xs font-semibold"
              >
                {publishing ? "Publishing..." : "Publish Photo"}
              </button>
            </form>
          )}

          {ngoPosts.map((post) => (
            <PostCard
              key={post.pubkey}
              post={post}
              ngo={ngo}
              onDonate={(n, p) => setDonateTarget({ ngo: n, post: p })}
              onFlagPost={(p) => setCurateTarget({ post: p, direction: 1 })}
            />
          ))}
        </div>

        <aside className="lg:col-span-5">
          <div className="bg-white border border-marm-border rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Trophy className="w-5 h-5 text-marm-blue" />
              <h2 className="text-base font-bold text-marm-ink">
                Top Supporters
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-5">
              <div className="bg-[#F7F9FB] rounded-xl p-3 border border-marm-border">
                <p className="text-[11px] text-marm-slate">SOL Raised</p>
                <p className="text-base font-bold text-marm-ink">
                  {formatSol(ngo.totalSolLamports)} SOL
                </p>
              </div>
              <div className="bg-[#F7F9FB] rounded-xl p-3 border border-marm-border">
                <p className="text-[11px] text-marm-slate">USDC Raised</p>
                <p className="text-base font-bold text-marm-ink">
                  ${formatUnits(ngo.totalUsdcUnits, 6)}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {ngoDonations.length === 0 ? (
                <p className="text-xs text-marm-slate leading-relaxed">
                  No direct tips recorded on this page yet. Be the first to
                  support {ngo.name} — 100% goes straight to their wallet!
                </p>
              ) : (
                ngoDonations.map((d, idx) => {
                  const amountLabel =
                    d.tokenKind === 0
                      ? `${formatSol(d.amount)} SOL`
                      : d.tokenKind === 1
                      ? `$${formatUnits(d.amount, 6)}`
                      : `${formatUnits(d.amount, 6)} $MARMS`;
                  return (
                    <div
                      key={d.pubkey}
                      className="p-3 rounded-xl bg-[#F7F9FB] border border-marm-border text-xs"
                    >
                      <div className="flex items-center justify-between font-semibold mb-1">
                        <span>
                          #{idx + 1} · {shortenAddress(d.donor, 4)}
                        </span>
                        <span className="text-marm-blue">{amountLabel}</span>
                      </div>
                      {d.message && (
                        <p className="text-marm-slate">
                          &ldquo;{d.message}&rdquo;
                        </p>
                      )}
                    </div>
                  );
                })
              )}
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

      {curateTarget && (
        <CurateModal
          ngo={curateTarget.ngo}
          post={curateTarget.post}
          defaultDirection={curateTarget.direction}
          mode={data.mode}
          onClose={() => setCurateTarget(null)}
          onSuccess={loadData}
        />
      )}
    </div>
  );
}

export default function NgoProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-marm-slate">
          Loading...
        </div>
      }
    >
      <NgoProfileContent />
    </Suspense>
  );
}
