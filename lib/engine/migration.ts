import type { PoolPoint } from "../types";

/** Group GeckoTerminal dex ids into venue families. Launchpads are bonding-curve venues, AMMs are where graduated liquidity lives. */
export const DEX_FAMILY: Record<string, { family: string; kind: "launchpad" | "amm" }> = {
  "pump-fun": { family: "Pump.fun curve", kind: "launchpad" },
  pumpswap: { family: "PumpSwap", kind: "amm" },
  "meteora-dbc": { family: "Meteora DBC (launchpad)", kind: "launchpad" },
  "raydium-launchlab": { family: "Raydium LaunchLab", kind: "launchpad" },
  "letsbonk-fun": { family: "LetsBonk.fun", kind: "launchpad" },
  "bags-fm": { family: "Bags", kind: "launchpad" },
  "boop-fun": { family: "Boop", kind: "launchpad" },
  moonit: { family: "Moonit", kind: "launchpad" },
  moonshot: { family: "Moonshot", kind: "launchpad" },
  heaven: { family: "Heaven", kind: "launchpad" },
  raydium: { family: "Raydium", kind: "amm" },
  "raydium-clmm": { family: "Raydium", kind: "amm" },
  meteora: { family: "Meteora", kind: "amm" },
  "meteora-damm-v2": { family: "Meteora", kind: "amm" },
  "meteora-dlmm-pro": { family: "Meteora", kind: "amm" },
  orca: { family: "Orca", kind: "amm" },
  humidifi: { family: "HumidiFi (prop AMM)", kind: "amm" },
  zerofi: { family: "ZeroFi (prop AMM)", kind: "amm" },
  "saros-amm": { family: "Saros", kind: "amm" },
  "saros-dlmm": { family: "Saros", kind: "amm" },
  byreal: { family: "Byreal", kind: "amm" },
  "pancakeswap-v3-solana": { family: "PancakeSwap", kind: "amm" },
};
export const familyOf = (dex: string) => DEX_FAMILY[dex]?.family ?? dex;
export const kindOf = (dex: string) => DEX_FAMILY[dex]?.kind ?? "amm";

const QUOTE_GROUP = (qs: string) => {
  const s = qs.normalize("NFKC").toUpperCase();
  if (s === "SOL" || s === "WSOL") return "SOL";
  if (s === "USDC") return "USDC";
  if (s === "USDT") return "USDT";
  return "Other";
};

export interface Bucket { key: string; res: number; v24: number; v1: number; pools: number }
export interface Aggregate { t: string; totals: Bucket; byFamily: Bucket[]; byQuote: Bucket[] }

function bucketize(points: PoolPoint[], keyOf: (p: PoolPoint) => string): Bucket[] {
  const m = new Map<string, Bucket>();
  for (const p of points) {
    const k = keyOf(p);
    const b = m.get(k) ?? { key: k, res: 0, v24: 0, v1: 0, pools: 0 };
    b.res += p.res ?? 0; b.v24 += p.v24; b.v1 += p.v1; b.pools += 1;
    m.set(k, b);
  }
  return [...m.values()].sort((a, b) => b.v24 - a.v24);
}

/** Pools whose volume quality is "suspect" are excluded by the caller so fake volume cannot fake a migration. */
export function aggregate(t: string, points: PoolPoint[]): Aggregate {
  const totals = bucketize(points, () => "all")[0] ?? { key: "all", res: 0, v24: 0, v1: 0, pools: 0 };
  return { t, totals, byFamily: bucketize(points, (p) => familyOf(p.dex)), byQuote: bucketize(points, (p) => QUOTE_GROUP(p.qs)) };
}

export interface ShareShift { key: string; resShareNow: number; resSharePrev: number; resShiftPp: number; v1ShareNow: number; v1SharePrev: number; v1ShiftPp: number; resNow: number; resPrev: number }

/**
 * Liquidity migration between two aggregates over the SAME set of pools (the caller passes pools seen in both).
 * Share-of-liquidity and share-of-1h-volume shifts, in percentage points.
 */
export function shareShifts(now: Bucket[], prev: Bucket[]): ShareShift[] {
  const tot = (bs: Bucket[], f: (b: Bucket) => number) => bs.reduce((s, b) => s + f(b), 0) || 1;
  const rN = tot(now, (b) => b.res), rP = tot(prev, (b) => b.res), vN = tot(now, (b) => b.v1), vP = tot(prev, (b) => b.v1);
  const keys = new Set([...now.map((b) => b.key), ...prev.map((b) => b.key)]);
  const get = (bs: Bucket[], k: string) => bs.find((b) => b.key === k);
  return [...keys].map((k) => {
    const n = get(now, k), p = get(prev, k);
    const resShareNow = ((n?.res ?? 0) / rN) * 100, resSharePrev = ((p?.res ?? 0) / rP) * 100;
    const v1ShareNow = ((n?.v1 ?? 0) / vN) * 100, v1SharePrev = ((p?.v1 ?? 0) / vP) * 100;
    return { key: k, resShareNow, resSharePrev, resShiftPp: resShareNow - resSharePrev, v1ShareNow, v1SharePrev, v1ShiftPp: v1ShareNow - v1SharePrev, resNow: n?.res ?? 0, resPrev: p?.res ?? 0 };
  }).sort((a, b) => Math.abs(b.v1ShiftPp) - Math.abs(a.v1ShiftPp));
}
