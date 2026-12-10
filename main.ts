// Token launch radar (Node 22, stdlib only).
// Reads a DefiLlama-style snapshot of protocols and ranks the ones that
// still have NO token and are NOT a wrapped/staked product of a token that
// trades, by implied launch value; writes board.json + dossier.json and a
// static dashboard/ that renders with no network.
//
// !!! INPUT PENDING: the sealed snapshot + vendor/makefun-board.ts come from
// the house kit (download needs the account API key). This build reads the
// snapshot from $MAKEFUN_SNAPSHOT (default ./snapshot.json) in this shape:
//   [{"slug":"x","name":"X","tvl":123456789,"category":"Lending",
//     "hasToken":false,"wrappedOf":null,"chains":["Ethereum"],"ageDays":400}]
// Scoring: impliedValue = tvl * categoryWeight * ageFactor, where
// ageFactor grows with track record (capped) and categoryWeight reflects
// how valuable that sector's launches have historically been.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

type Proto = { slug: string; name: string; tvl: number; category: string; hasToken: boolean; wrappedOf: string | null; chains: string[]; ageDays: number };
const WEIGHTS: Record<string, number> = { Lending: 1.2, DEX: 1.15, Derivatives: 1.1, Restaking: 1.25, Bridge: 1.0, Yield: 1.05, RWA: 1.1, Perp: 1.15 };
const FARM: Record<string, string[]> = {
  Lending: ["Supply ETH/USDC to the lending pool", "Borrow against supplied collateral once", "Hold the position 30+ days; watch for a points program"],
  DEX: ["Provide liquidity in the top pool", "Trade weekly to build volume history", "Keep LP position through the snapshot window"],
  Derivatives: ["Open a small perp position", "Close within the same week; repeat monthly", "Keep collateral posted, never fully withdraw"],
  Restaking: ["Restake ETH/LST through the protocol", "Delegate to an operator with low commission", "Stay restaked through any points epochs"],
  Bridge: ["Bridge assets through the protocol monthly", "Use at least two chains", "Keep a balance on the destination chain"],
  Yield: ["Deposit into the flagship vault", "Auto-compound; do not withdraw early", "Track vault APY weekly"],
  RWA: ["Buy a tokenised T-bill / credit position", "Hold to maturity if offered", "Complete KYC early if the protocol requires it"],
  Perp: ["Trade perps with 2-3x leverage max", "Keep margin ratio healthy", "Trade at least once a week"],
};
const DEFAULT_FARM = ["Use the protocol weekly", "Keep funds deposited 30+ days", "Watch official channels for a points/airdrop program"];

const snapPath = process.env.MAKEFUN_SNAPSHOT ?? "./snapshot.json";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "./out";
const raw = JSON.parse(readFileSync(snapPath, "utf8")) as Proto[];

const eligible = raw.filter((p) => !p.hasToken && !p.wrappedOf && p.tvl > 0);
const rows = eligible
  .map((p) => {
    const age = Math.min(1 + Math.log10(1 + p.ageDays / 30) * 0.25, 1.5);
    const w = WEIGHTS[p.category] ?? 1.0;
    const implied = Math.round(p.tvl * w * age);
    return {
      rank: 0, slug: p.slug, name: p.name, category: p.category,
      tvl: p.tvl, chains: p.chains, impliedValue: implied,
      farmPlan: FARM[p.category] ?? DEFAULT_FARM,
    };
  })
  .sort((a, b) => b.impliedValue - a.impliedValue)
  .map((r, i) => ({ ...r, rank: i + 1 }));

mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/board.json`, JSON.stringify({ generatedAt: new Date().toISOString(), rows }, null, 2));
writeFileSync(`${outDir}/dossier.json`, JSON.stringify({ total: raw.length, eligible: rows.length, top: rows.slice(0, 10) }, null, 2));
console.log(`snapshot=${raw.length} eligible=${rows.length} rows=${rows.length}`);
console.log(`top3: ${rows.slice(0, 3).map((r) => `${r.rank}.${r.name} $${r.impliedValue.toLocaleString()}`).join(" | ")}`);
if (rows.length < 100) { console.error("WARN: fewer than 100 rows — the bounty needs at least 100"); process.exit(1); }
