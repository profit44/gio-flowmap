import type { PoolPoint } from "../types";

export interface QualityResult { pool: string; name: string; dex: string; score: number; tier: "organic" | "mixed" | "suspect"; flags: { code: string; text: string; penalty: number }[]; avgTradeUsd: number | null; turnover24: number | null; txPerTrader: number | null }

const CONFUSABLE = /[\u0370-\u03FF\u0400-\u04FF\u0530-\u058F\u13A0-\u13FF]/;
const STABLE = /^(USDC|USDT|USDS|PYUSD|USDG|USD1|FDUSD|DAI|USDE)$/i;

/** Volume Quality: transparent heuristic penalties. Never a verdict of fraud; each flag states the measurement that triggered it. */
export function scoreVolumeQuality(p: PoolPoint): QualityResult {
  const flags: QualityResult["flags"] = [];
  const avgTradeUsd = p.tx24 > 0 ? p.v24 / p.tx24 : null;
  const turnover24 = p.res && p.res > 0 ? p.v24 / p.res : null;
  const txPerTrader = p.ut24 > 0 ? p.tx24 / p.ut24 : null;
  const add = (code: string, text: string, penalty: number) => flags.push({ code, text, penalty });

  if (p.v24 > 0 && turnover24 != null && turnover24 >= 50)
    add("extreme_turnover", `24h volume is ${turnover24.toFixed(0)}x the pool's liquidity; real depth cannot absorb that much organic flow.`, turnover24 >= 1000 ? 45 : 30);
  if (avgTradeUsd != null && avgTradeUsd >= 20_000 && p.ut24 < 100)
    add("large_trades_few_wallets", `Average trade is $${Math.round(avgTradeUsd).toLocaleString("en-US")} across only ${p.ut24} unique wallets in 24h.`, 25);
  if (txPerTrader != null && txPerTrader >= 40 && p.tx24 >= 500)
    add("repetitive_wallets", `${txPerTrader.toFixed(0)} trades per unique wallet in 24h (${p.tx24.toLocaleString("en-US")} trades, ${p.ut24} wallets).`, 20);
  if (p.buyers24 >= 200 && p.sellers24 / Math.max(p.buyers24, 1) < 0.02)
    add("sellers_missing", `${p.buyers24} buyers but only ${p.sellers24} sellers in 24h: selling may be restricted or uneconomic. Check before buying.`, 30);
  if (p.bs && p.qs && p.bs.normalize("NFKC").toUpperCase() === p.qs.normalize("NFKC").toUpperCase())
    add("mirror_pair", `Base and quote share the symbol "${p.qs}" (look-alike pair); headline volume here is not comparable to real markets.`, 35);
  else if (STABLE.test(p.bs.normalize("NFKC")) && STABLE.test(p.qs.normalize("NFKC")) && p.v24 > 1e6 && p.ut24 < 50)
    add("thin_stable_pair", `Stable/stable pair with $${(p.v24 / 1e6).toFixed(1)}M volume from ${p.ut24} wallets.`, 25);
  if (CONFUSABLE.test(p.bs + p.qs))
    add("homoglyph_symbol", "Token symbol uses look-alike (non-Latin) characters that imitate a well-known ticker.", 25);
  if (p.res != null && (p.res > 1e9 || (p.fdv != null && p.fdv > 0 && p.res > 2 * p.fdv && p.res > 1e6)))
    add("implausible_reserve", `Reported liquidity of ${(p.res / 1e6).toFixed(0)}M is implausible for this pool (above $1B or more than 2x the token's FDV); likely a pricing artifact, so it is excluded from flow totals.`, 60);
  if (p.res != null && p.res < 1_000 && p.v24 >= 100_000)
    add("hollow_pool", `Pool liquidity is only $${p.res.toFixed(0)} while 24h volume is $${Math.round(p.v24).toLocaleString("en-US")}.`, 20);

  const score = Math.max(0, 100 - flags.reduce((s, f) => s + f.penalty, 0));
  // An implausible reserve is a data artifact: whatever else the pool shows, its numbers cannot be used as flow.
  const tier = flags.some((f) => f.code === "implausible_reserve") ? "suspect" : score >= 70 ? "organic" : score >= 40 ? "mixed" : "suspect";
  return { pool: p.a, name: p.n, dex: p.dex, score, tier, flags, avgTradeUsd, turnover24, txPerTrader };
}

export interface QualitySummary { pools: number; totalV24: number; suspectV24: number; mixedV24: number; organicV24: number; suspectShare: number; organicShare: number }

export function summarizeQuality(points: PoolPoint[], results: QualityResult[]): QualitySummary {
  const byPool = new Map(results.map((r) => [r.pool, r]));
  let total = 0, s = 0, m = 0, o = 0;
  for (const p of points) {
    const r = byPool.get(p.a);
    if (!r) continue;
    total += p.v24;
    if (r.tier === "suspect") s += p.v24; else if (r.tier === "mixed") m += p.v24; else o += p.v24;
  }
  return { pools: results.length, totalV24: total, suspectV24: s, mixedV24: m, organicV24: o, suspectShare: total ? s / total : 0, organicShare: total ? o / total : 0 };
}
