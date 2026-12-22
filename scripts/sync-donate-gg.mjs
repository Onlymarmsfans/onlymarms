#!/usr/bin/env node
/**
 * Syncs live Pump.fun Charity Coins + verified nonprofit beneficiaries
 * from Donate.gg's public v2 API into app/src/lib/donateGgSnapshot.json.
 *
 * Keeps the frontend 100% static (zero backend servers, avoids CORS).
 * Run anytime: node scripts/sync-donate-gg.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  console.log("Fetching top Pump.fun Charity Coins from Donate.gg...");
  const coinsRes = await fetch("https://api.donate.gg/api/v2/coins?limit=30");
  if (!coinsRes.ok) throw new Error(`Coins API failed: ${coinsRes.status}`);
  const coinsJson = await coinsRes.json();
  const coins = (coinsJson.items || []).filter(
    (c) => !c.hidden && c.chainId === 101
  );

  // Build <type>:<id> lookup list
  const typedIds = [
    ...new Set(
      coins.flatMap((c) =>
        (c.fundedBeneficiaries || []).map((b) => `${b.type}:${b.id}`)
      )
    ),
  ];

  let beneficiariesMap = {};
  if (typedIds.length > 0) {
    const benRes = await fetch(
      `https://api.donate.gg/api/v2/beneficiaries/lookup?ids=${encodeURIComponent(
        typedIds.join(",")
      )}`
    );
    if (benRes.ok) {
      const benJson = await benRes.json();
      const list = Array.isArray(benJson) ? benJson : benJson.items || [];
      for (const item of list) {
        if (item && item.id) {
          beneficiariesMap[item.id] = item;
        }
      }
    }
  }

  // Enrich each coin with full beneficiary info (name, donate.gg URL, image, website)
  const enriched = [];
  for (const coin of coins.slice(0, 24)) {
    const firstBen = (coin.fundedBeneficiaries || [])[0];
    let beneficiary = firstBen ? beneficiariesMap[firstBen.id] || null : null;

    // Fetch full charity details if available for description & website
    if (firstBen && firstBen.type === "charity") {
      try {
        const detailRes = await fetch(
          `https://api.donate.gg/api/v2/charities/${firstBen.id}`
        );
        if (detailRes.ok) {
          const detail = await detailRes.json();
          beneficiary = { ...beneficiary, ...detail };
        }
      } catch {
        // fall back to lookup summary
      }
    }

    enriched.push({
      rank: coin.rank,
      address: coin.address,
      name: coin.name,
      symbol: coin.symbol,
      imageUrl: coin.imageUrl,
      creatorAddress: coin.creatorAddress,
      totalUsd: Math.round(Number(coin.stats?.totalUsdE6 || 0) / 1_000_000),
      donationCount: coin.stats?.donationCount || 0,
      lastDonationAt: coin.stats?.lastDonationAt || null,
      beneficiary: beneficiary
        ? {
            id: beneficiary.id,
            type: beneficiary.type || firstBen?.type || "charity",
            name: beneficiary.name,
            description: beneficiary.description || "",
            imageUrl: beneficiary.imageUrl || null,
            donateUrl: beneficiary.url || `https://www.donate.gg`,
            websiteUrl: beneficiary.websiteUrl || null,
            registrationNumber: beneficiary.registrationNumber || null,
            country: beneficiary.country || null,
          }
        : null,
    });
  }

  const output = {
    fetchedAt: new Date().toISOString(),
    source: "https://api.donate.gg/api/v2",
    coins: enriched,
  };

  const outPath = path.resolve(
    __dirname,
    "../app/src/lib/donateGgSnapshot.json"
  );
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
  console.log(`Synced ${enriched.length} verified Pump.fun Charity Coins → ${outPath}`);
  for (const c of enriched.slice(0, 6)) {
    console.log(
      `  #${c.rank} ${c.name} ($${c.symbol}) — $${c.totalUsd.toLocaleString()} → ${
        c.beneficiary?.name || "Unknown"
      }`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
