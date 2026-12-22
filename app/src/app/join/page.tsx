"use client";

import React, { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { CheckCircle2, Upload } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { fetchPlatformData, registerNgoOnChain } from "@/lib/solana";
import {
  compressImageForSolana,
  CompressedImageResult,
} from "@/lib/imageCompressor";
import { shortenAddress } from "@/lib/constants";

export default function JoinPage() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const [mode, setMode] = useState<"onchain" | "preview">("preview");

  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [bio, setBio] = useState("");
  const [payoutWallet, setPayoutWallet] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [regStatus, setRegStatus] = useState<string | null>(null);
  const [regError, setRegError] = useState<string | null>(null);

  const [compressed, setCompressed] = useState<CompressedImageResult | null>(
    null
  );

  useEffect(() => {
    fetchPlatformData(connection).then((res) => setMode(res.mode));
  }, [connection]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegStatus(null);

    if (mode === "preview") {
      setRegStatus(
        `Preview Mode: "${name}" is ready to join the verification queue once live.`
      );
      return;
    }

    if (
      !wallet.publicKey ||
      !wallet.signTransaction ||
      !wallet.signAllTransactions
    ) {
      setRegError("Connect your Solana wallet first.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await registerNgoOnChain(
        connection,
        {
          publicKey: wallet.publicKey,
          signTransaction: wallet.signTransaction,
          signAllTransactions: wallet.signAllTransactions,
        },
        {
          payoutWallet: payoutWallet.trim() || wallet.publicKey.toBase58(),
          name: name.trim(),
          tagline: tagline.trim(),
          bio: bio.trim(),
          websiteUrl: websiteUrl.trim(),
          xHandle: xHandle.trim(),
          proofUrl: proofUrl.trim(),
        }
      );
      setRegStatus(
        `Registered! Share your verification link so the community can vouch for you (${shortenAddress(
          res.signature,
          6
        )}).`
      );
    } catch (err: unknown) {
      setRegError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePreviewCompress = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const result = await compressImageForSolana(file, 22, 640);
      setCompressed(result);
    } catch {
      // ignore preview error
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FB]">
      <Navbar mode={mode} />

      <main className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-10 flex-1">
        <div className="mb-6">
          <h1 className="text-3xl font-extrabold text-marm-ink">
            Join as an NGO or Research Lab
          </h1>
          <p className="text-sm text-marm-slate mt-1.5">
            Keep 100% of every donation. Add your official link so supporters
            can verify your wallet and vouch for your page.
          </p>
        </div>

        <form
          onSubmit={handleRegister}
          className="bg-white border border-marm-border rounded-2xl p-6 space-y-4 shadow-sm"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-marm-slate mb-1">
                Organization Name *
              </label>
              <input
                type="text"
                maxLength={64}
                required
                placeholder="Alpine Wildlife Fund"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-marm-border text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-marm-slate mb-1">
                X / Social Handle
              </label>
              <input
                type="text"
                maxLength={32}
                placeholder="@AlpineWildlife"
                value={xHandle}
                onChange={(e) => setXHandle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-marm-border text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-marm-slate mb-1">
              Short Tagline
            </label>
            <input
              type="text"
              maxLength={120}
              placeholder="Protecting alpine habitats through open field science."
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-marm-border text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-marm-slate mb-1">
              What do donations fund?
            </label>
            <textarea
              rows={3}
              maxLength={320}
              placeholder="Tell supporters about your research or conservation mission..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-marm-border text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-marm-slate mb-1">
                Website
              </label>
              <input
                type="url"
                maxLength={160}
                placeholder="https://yourorg.org"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-marm-border text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-marm-slate mb-1">
                Public Proof Post (X or Website) *
              </label>
              <input
                type="url"
                maxLength={160}
                required
                placeholder="https://x.com/yourorg/status/..."
                value={proofUrl}
                onChange={(e) => setProofUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-marm-border text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-marm-slate mb-1">
              Donation Wallet Address (optional — defaults to connected wallet)
            </label>
            <input
              type="text"
              placeholder={wallet.publicKey?.toBase58() || "Solana address"}
              value={payoutWallet}
              onChange={(e) => setPayoutWallet(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-marm-border text-sm font-mono"
            />
          </div>

          {/* Optional photo test */}
          <div className="pt-2 border-t border-marm-border">
            <label className="flex items-center gap-3 p-3.5 rounded-xl border border-dashed border-marm-border hover:border-marm-blue cursor-pointer bg-[#F7F9FB]">
              <Upload className="w-5 h-5 text-marm-blue shrink-0" />
              <div className="text-xs">
                <span className="font-semibold text-marm-ink block">
                  Preview a cover photo (optional)
                </span>
                <span className="text-marm-slate">
                  Automatically optimized for fast, permanent hosting.
                </span>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handlePreviewCompress}
                className="hidden"
              />
            </label>
            {compressed && (
              <div className="mt-3 flex items-center gap-3 text-xs text-emerald-700">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Photo optimized to {(compressed.bytes.length / 1024).toFixed(1)}{" "}
                  KB!
                </span>
              </div>
            )}
          </div>

          {regError && (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3">
              {regError}
            </p>
          )}
          {regStatus && (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
              {regStatus}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-full bg-marm-blue hover:bg-marm-blueDark disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            {submitting ? "Creating Page..." : "Create NGO Page"}
          </button>
        </form>
      </main>
    </div>
  );
}
