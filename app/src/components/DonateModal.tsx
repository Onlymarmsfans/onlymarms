"use client";

import React, { useState } from "react";
import { X, Heart, ExternalLink } from "lucide-react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { donateDirectFallback, donateOnChain } from "@/lib/solana";
import { CLUSTER_LABEL, shortenAddress } from "@/lib/constants";
import { NgoView, PostView } from "@/lib/types";

interface DonateModalProps {
  ngo: NgoView;
  post?: PostView | null;
  mode: "onchain" | "preview";
  onClose: () => void;
  onSuccess: () => void;
}

export function DonateModal({
  ngo,
  post,
  mode,
  onClose,
  onSuccess,
}: DonateModalProps) {
  const { connection } = useConnection();
  const wallet = useWallet();

  const [tokenKind, setTokenKind] = useState<"SOL" | "USDC" | "ONLYMARMS">(
    "USDC"
  );
  const [amount, setAmount] = useState("25");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [txSig, setTxSig] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const presets =
    tokenKind === "SOL"
      ? ["0.1", "0.25", "1", "5"]
      : tokenKind === "USDC"
      ? ["5", "25", "100", "250"]
      : ["10000", "50000", "250000", "1000000"];

  const explorerClusterParam = CLUSTER_LABEL.toLowerCase().includes("mainnet")
    ? ""
    : "?cluster=devnet";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setTxSig(null);

    const parsed = parseFloat(amount);
    if (isNaN(parsed) || parsed <= 0) {
      setError("Enter a valid amount.");
      return;
    }

    if (
      !wallet.publicKey ||
      !wallet.signTransaction ||
      !wallet.signAllTransactions
    ) {
      setError("Connect your Phantom or Solflare wallet first.");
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
        mode === "onchain"
          ? await donateOnChain(connection, minimalWallet, {
              ngo,
              post,
              tokenKind,
              amountUi: parsed,
              message: message.trim().slice(0, 140),
            })
          : await donateDirectFallback(connection, minimalWallet, {
              payoutWallet: ngo.payoutWallet,
              tokenKind,
              amountUi: parsed,
            });

      setTxSig(sig);
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Transaction failed.");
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
              Support {ngo.name}
            </h3>
            <p className="text-xs text-marm-slate">
              100% goes straight to {shortenAddress(ngo.payoutWallet, 5)} · 0%
              fee.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-gray-100 text-marm-slate"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {(["USDC", "SOL", "ONLYMARMS"] as const).map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => {
                  setTokenKind(t);
                  setAmount(t === "SOL" ? "0.25" : t === "USDC" ? "25" : "50000");
                }}
                className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  tokenKind === t
                    ? "bg-marm-blue text-white border-marm-blue"
                    : "bg-white text-marm-ink border-marm-border hover:border-marm-blue"
                }`}
              >
                {t === "ONLYMARMS" ? "$ONLYMARMS" : t}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-marm-slate mb-1.5">
              Amount ({tokenKind === "ONLYMARMS" ? "$ONLYMARMS" : tokenKind})
            </label>
            <input
              type="number"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-marm-border text-sm font-medium focus:outline-none focus:border-marm-blue"
              required
            />
            <div className="flex gap-2 mt-2">
              {presets.map((p) => (
                <button
                  type="button"
                  key={p}
                  onClick={() => setAmount(p)}
                  className="flex-1 py-1.5 rounded-lg bg-gray-100 hover:bg-marm-blue/10 hover:text-marm-blue text-xs font-medium text-marm-slate"
                >
                  {tokenKind === "USDC" ? `$${p}` : p}
                </button>
              ))}
            </div>
          </div>

          {mode === "onchain" && (
            <div>
              <label className="block text-xs font-semibold text-marm-slate mb-1.5">
                Leave a note (optional)
              </label>
              <input
                type="text"
                maxLength={140}
                placeholder="For the marmots!"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-marm-border text-sm focus:outline-none focus:border-marm-blue"
              />
            </div>
          )}

          {error && (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3">
              {error}
            </p>
          )}
          {txSig && (
            <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between gap-2">
              <span>Sent directly! Thank you.</span>
              <a
                href={`https://solscan.io/tx/${txSig}${explorerClusterParam}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold underline shrink-0"
              >
                View Tx <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-full bg-marm-blue hover:bg-marm-blueDark disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Heart className="w-4 h-4" />
            {busy
              ? "Confirming in wallet..."
              : `Send ${amount} ${
                  tokenKind === "ONLYMARMS" ? "$ONLYMARMS" : tokenKind
                }`}
          </button>
        </form>
      </div>
    </div>
  );
}
