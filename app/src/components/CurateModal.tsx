"use client";

import React, { useEffect, useState } from "react";
import { X, Shield, Flag, RotateCcw } from "lucide-react";
import { PublicKey } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  fetchUserStake,
  flagPostOnChain,
  stakeNgoModerationOnChain,
  unflagPostOnChain,
  unstakeNgoModerationOnChain,
  UserStakeView,
} from "@/lib/solana";
import { formatUnits, shortenAddress } from "@/lib/constants";
import { NgoView, PostView } from "@/lib/types";

interface CurateModalProps {
  ngo?: NgoView | null;
  post?: PostView | null;
  defaultDirection?: 0 | 1;
  mode: "onchain" | "preview";
  onClose: () => void;
  onSuccess: () => void;
}

export function CurateModal({
  ngo,
  post,
  defaultDirection = 0,
  mode,
  onClose,
  onSuccess,
}: CurateModalProps) {
  const { connection } = useConnection();
  const wallet = useWallet();

  const isPostTarget = Boolean(post);
  const [direction, setDirection] = useState<0 | 1>(
    isPostTarget ? 1 : defaultDirection
  );
  const [amount, setAmount] = useState("100000");
  const [existingStake, setExistingStake] = useState<UserStakeView | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "onchain" || !wallet.publicKey) return;
    const targetKeyStr = isPostTarget ? post?.pubkey : ngo?.pubkey;
    if (!targetKeyStr) return;
    try {
      fetchUserStake(
        connection,
        wallet.publicKey,
        isPostTarget ? 1 : 0,
        new PublicKey(targetKeyStr)
      ).then((s) => {
        if (s) {
          setExistingStake(s);
          setDirection(s.direction);
        }
      });
    } catch {
      // ignore invalid pubkey in preview
    }
  }, [connection, wallet.publicKey, mode, isPostTarget, post?.pubkey, ngo?.pubkey]);

  const nowSecs = Math.floor(Date.now() / 1000);
  const canUnstake = existingStake ? nowSecs >= existingStake.unlockAt : false;

  const handleStake = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus(null);

    const parsed = parseFloat(amount);
    if (isNaN(parsed) || parsed <= 0) {
      setError("Enter a valid amount.");
      return;
    }

    if (mode === "preview") {
      setStatus(
        "Community curation activates automatically once the Solana program is deployed on this cluster."
      );
      return;
    }

    if (
      !wallet.publicKey ||
      !wallet.signTransaction ||
      !wallet.signAllTransactions
    ) {
      setError("Connect your Solana wallet first.");
      return;
    }

    try {
      setBusy(true);
      const minimalWallet = {
        publicKey: wallet.publicKey,
        signTransaction: wallet.signTransaction,
        signAllTransactions: wallet.signAllTransactions,
      };
      const sig =
        isPostTarget && post
          ? await flagPostOnChain(
              connection,
              minimalWallet,
              post.ngoId,
              post.postIndex,
              parsed
            )
          : ngo
          ? await stakeNgoModerationOnChain(
              connection,
              minimalWallet,
              ngo.ngoId,
              direction,
              parsed
            )
          : "";

      setStatus(`Confirmed! (${shortenAddress(sig, 6)})`);
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Transaction failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleUnstake = async () => {
    if (
      !wallet.publicKey ||
      !wallet.signTransaction ||
      !wallet.signAllTransactions
    ) {
      setError("Connect your Solana wallet first.");
      return;
    }
    setError(null);
    setStatus(null);
    try {
      setBusy(true);
      const minimalWallet = {
        publicKey: wallet.publicKey,
        signTransaction: wallet.signTransaction,
        signAllTransactions: wallet.signAllTransactions,
      };
      const sig =
        isPostTarget && post
          ? await unflagPostOnChain(
              connection,
              minimalWallet,
              post.ngoId,
              post.postIndex
            )
          : ngo
          ? await unstakeNgoModerationOnChain(
              connection,
              minimalWallet,
              ngo.ngoId
            )
          : "";
      setExistingStake(null);
      setStatus(`Stake withdrawn! (${shortenAddress(sig, 6)})`);
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Withdraw failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-marm-border max-w-md w-full shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-marm-border flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-marm-ink">
              {isPostTarget ? "Report Post" : `Verify ${ngo?.name || "NGO"}`}
            </h3>
            <p className="text-xs text-marm-slate">
              Community-moderated with $ONLYMARMS (refundable after 24h).
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-gray-100 text-marm-slate"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleStake} className="p-5 space-y-4">
          {existingStake && (
            <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-marm-ink">
                  Your Active {existingStake.direction === 0 ? "Vouch" : "Report"}
                </span>
                <span className="font-bold text-marm-blue">
                  {formatUnits(existingStake.amountUnits, 6)} $ONLYMARMS
                </span>
              </div>
              <button
                type="button"
                onClick={handleUnstake}
                disabled={busy || !canUnstake}
                className="w-full py-2 rounded-lg bg-white border border-sky-300 hover:bg-sky-100 disabled:opacity-50 text-xs font-semibold text-marm-ink flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {canUnstake
                  ? "Withdraw Stake"
                  : `Unlocks in ${Math.max(
                      1,
                      Math.ceil((existingStake.unlockAt - nowSecs) / 3600)
                    )}h`}
              </button>
            </div>
          )}

          {!isPostTarget && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDirection(0)}
                className={`py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border ${
                  direction === 0
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-white text-marm-ink border-marm-border"
                }`}
              >
                <Shield className="w-4 h-4" />
                Vouch (Legit)
              </button>
              <button
                type="button"
                onClick={() => setDirection(1)}
                className={`py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border ${
                  direction === 1
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-white text-marm-ink border-marm-border"
                }`}
              >
                <Flag className="w-4 h-4" />
                Report (Fake)
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-marm-slate mb-1.5">
              $ONLYMARMS to Lock (Withdrawable after 24h)
            </label>
            <input
              type="number"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-marm-border text-sm font-medium focus:outline-none focus:border-marm-blue"
              required
            />
          </div>

          {error && (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3">
              {error}
            </p>
          )}
          {status && (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
              {status}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className={`w-full py-3 rounded-full text-white text-sm font-semibold transition-colors disabled:opacity-50 ${
              direction === 0
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            {busy
              ? "Confirming..."
              : direction === 0
              ? "Vouch for this NGO"
              : "Submit Report"}
          </button>
        </form>
      </div>
    </div>
  );
}
