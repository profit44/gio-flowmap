import type { CategoryPoint, NarrativePoint } from "../types";

/** CoinGecko category ids that describe Solana launchpad / meme ecosystems (verified against /coins/categories on 8 Dec 2026). */
export const SOLANA_SECTOR_IDS = [
  "solana-meme-coins", "pump-fun", "letsbonk-fun-ecosystem", "believe-app-ecosystem", "bagsapp-ecosystem", "moonshot-ecosystem", "pump-fun-creator", "jupiter-dtf",
] as const;

export interface SectorRow { id: string; name: string; mcap: number | null; mcap24: number | null; vol24: number | null; volToMcap: number | null; shareOfLaunchpadMcap: number | null; shareShiftPp: number | null; baselineT: string | null }

/** Launchpad ecosystems compete for the same meme flow, so their shares of combined market cap form the rotation signal. */
const LAUNCHPAD_IDS = new Set(["pump-fun", "letsbonk-fun-ecosystem", "believe-app-ecosystem", "bagsapp-ecosystem", "moonshot-ecosystem"]);

export function sectorRotation(now: CategoryPoint[], prev: CategoryPoint[] | null, prevT: string | null): SectorRow[] {
  const lpTotal = (cs: CategoryPoint[]) => cs.filter((c) => LAUNCHPAD_IDS.has(c.id)).reduce((s, c) => s + (c.mcap ?? 0), 0);
  const tNow = lpTotal(now), tPrev = prev ? lpTotal(prev) : 0;
  return now.map((c) => {
    const isLp = LAUNCHPAD_IDS.has(c.id);
    const share = isLp && tNow > 0 && c.mcap != null ? (c.mcap / tNow) * 100 : null;
    const p = prev?.find((x) => x.id === c.id);
    const prevShare = isLp && p && tPrev > 0 && p.mcap != null ? (p.mcap / tPrev) * 100 : null;
    return {
      id: c.id, name: c.name, mcap: c.mcap, mcap24: c.mcap24, vol24: c.vol24,
      volToMcap: c.mcap && c.vol24 != null ? c.vol24 / c.mcap : null,
      shareOfLaunchpadMcap: share, shareShiftPp: share != null && prevShare != null ? share - prevShare : null, baselineT: p ? prevT : null,
    };
  }).sort((a, b) => (b.mcap ?? 0) - (a.mcap ?? 0));
}

export interface NarrativeMomentum extends NarrativePoint { momentum: number | null; label: "accelerating" | "cooling" | "fading" | "mixed" }

/** Narrative momentum from GeckoTerminal onchain categories (cross-chain, as returned by the API). */
export function narrativeMomentum(rows: NarrativePoint[]): NarrativeMomentum[] {
  return rows.filter((r) => (r.vol24 ?? 0) > 0).map((r) => {
    const h1 = r.vch1, h6 = r.vch6, h24 = r.vch24;
    let label: NarrativeMomentum["label"] = "mixed";
    if (h1 != null && h6 != null && h1 > 0 && h6 > 0) label = "accelerating";
    else if (h1 != null && h6 != null && h1 < 0 && h6 > 0) label = "cooling";
    else if (h1 != null && h6 != null && h24 != null && h1 < 0 && h6 < 0 && h24 < 0) label = "fading";
    const momentum = h1 != null && h6 != null ? Math.round((0.6 * clamp(h1) + 0.4 * clamp(h6)) * 10) / 10 : null;
    return { ...r, momentum, label };
  }).sort((a, b) => (b.momentum ?? -1e9) - (a.momentum ?? -1e9));
}
const clamp = (v: number) => Math.max(-100, Math.min(300, v));
