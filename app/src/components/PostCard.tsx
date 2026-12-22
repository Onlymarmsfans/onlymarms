"use client";

import React from "react";
import Link from "next/link";
import { Lock, Heart, Flag, BadgeCheck, DollarSign } from "lucide-react";
import { formatSol } from "@/lib/constants";
import { NgoView, PostView } from "@/lib/types";

interface PostCardProps {
  post: PostView;
  ngo?: NgoView;
  onDonate: (ngo: NgoView, post: PostView) => void;
  onFlagPost: (post: PostView) => void;
}

export function PostCard({ post, ngo, onDonate, onFlagPost }: PostCardProps) {
  const progressPct =
    post.unlockGoalLamports > 0
      ? Math.min(
          100,
          Math.round((post.raisedLamports / post.unlockGoalLamports) * 100)
        )
      : 100;

  return (
    <article className="bg-white border border-marm-border rounded-2xl overflow-hidden shadow-sm">
      {/* Creator Header */}
      <div className="px-4 py-3.5 flex items-center justify-between gap-3">
        <Link
          href={`/ngo?id=${post.ngoId}`}
          className="flex items-center gap-3 min-w-0 group"
        >
          <div className="w-11 h-11 rounded-full overflow-hidden bg-sky-100 border border-marm-border shrink-0">
            {ngo?.avatarDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={ngo.avatarDataUrl}
                alt={ngo.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-bold text-marm-blue">
                {ngo?.name.charAt(0) || "M"}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <span className="font-semibold text-[15px] text-marm-ink group-hover:text-marm-blue truncate">
                {ngo?.name || `NGO #${post.ngoId}`}
              </span>
              {ngo?.tier === "verified" && (
                <BadgeCheck className="w-4 h-4 text-marm-blue shrink-0 fill-marm-blue/10" />
              )}
            </div>
            <p className="text-xs text-marm-slate truncate">
              {ngo?.xHandle || "@onlymarms"}
            </p>
          </div>
        </Link>

        {ngo && (
          <button
            onClick={() => onDonate(ngo, post)}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-marm-blue/10 hover:bg-marm-blue text-marm-blue hover:text-white text-xs font-semibold transition-colors shrink-0"
          >
            <DollarSign className="w-3.5 h-3.5" />
            Send Tip
          </button>
        )}
      </div>

      {/* Caption above image (classic OnlyFans / social feel) */}
      <div className="px-4 pb-3">
        <p className="text-[15px] font-medium text-marm-ink leading-snug">
          {post.teaserTitle}
        </p>
        {post.caption && (
          <p className="text-sm text-marm-slate mt-1 leading-relaxed">
            {post.caption}
          </p>
        )}
      </div>

      {/* Full-bleed Photo */}
      <div className="relative bg-gray-900 aspect-[4/3] overflow-hidden">
        {post.mediaDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.mediaDataUrl}
            alt={post.teaserTitle}
            className={`w-full h-full object-cover transition-all duration-500 ${
              !post.isUnlocked || post.isQuarantined
                ? "blur-2xl scale-110 opacity-80"
                : "blur-0 scale-100"
            }`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">
            Loading photo...
          </div>
        )}

        {/* Locked Overlay */}
        {!post.isUnlocked && !post.isQuarantined && (
          <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-14 h-14 rounded-full bg-marm-blue flex items-center justify-center mb-3 shadow-lg">
              <Lock className="w-6 h-6" />
            </div>
            <p className="text-lg font-bold mb-1">Unlock for Everyone</p>
            <p className="text-sm text-white/85 max-w-xs mb-4">
              {formatSol(post.raisedLamports)} of{" "}
              {formatSol(post.unlockGoalLamports)} SOL raised ({progressPct}%)
            </p>

            <div className="w-full max-w-xs bg-white/25 rounded-full h-2 overflow-hidden mb-5">
              <div
                className="bg-marm-blue h-full rounded-full transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {ngo && (
              <button
                onClick={() => onDonate(ngo, post)}
                className="px-6 py-2.5 rounded-full bg-marm-blue hover:bg-marm-blueDark text-white text-sm font-semibold shadow-lg transition-colors"
              >
                Tip to Unlock
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="px-4 py-3 flex items-center justify-between border-t border-marm-border/60">
        <div className="flex items-center gap-4">
          {ngo && (
            <button
              onClick={() => onDonate(ngo, post)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-marm-ink hover:text-marm-blue transition-colors"
            >
              <Heart className="w-4 h-4 text-marm-blue" />
              Support {ngo.name.split(" ")[0]}
            </button>
          )}
          {post.raisedLamports > 0 && (
            <span className="text-xs text-marm-slate">
              {formatSol(post.raisedLamports)} SOL tipped
            </span>
          )}
        </div>

        <button
          onClick={() => onFlagPost(post)}
          className="inline-flex items-center gap-1 text-xs text-marm-slate hover:text-rose-600 transition-colors"
          title="Report spam or inappropriate content"
        >
          <Flag className="w-3.5 h-3.5" />
          Report
        </button>
      </div>
    </article>
  );
}
