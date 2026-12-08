import type { HistPoint, PoolPoint } from "../types";
import { minutesBetween, pctChange } from "../format";

export const DIVERGENCE_RULES = {
  /** Baseline window: the stored snapshot closest to 60 min before "now", within 40–180 min. */
  baselineMinMinutes: 40,
  baselineMaxMinutes: 180,
  baselineTargetMinutes: 60,
  /** Long baseline for the historical comparison: closest to 6 h before, within 4–9 h. */
  longMinMinutes: 240,
  longMaxMinutes: 540,
  longTargetMinutes: 360,
  /** Volume is "rising" if 1h volume is >= 1.5x the baseline's 1h volume, or 1h trade count is >= 1.5x. */
  volumeRatio: 1.5,
  /** Ignore tiny pools and tiny volume: noise, not signal. */
  minBaselineReserveUsd: 20_000,
  minCurrentVolume1hUsd: 5_000,
  /** Liquidity is "weakening" if reserve_in_usd fell by at least 15% versus the baseline. */
  reserveDropPct: -15,
  /** Composition thresholds used to explain the liquidity drop. */
  lpWithdrawalKPct: -10,
  drainQuotePct: -15,
} as const;

export type DivergenceCause = "lp_withdrawal" | "one_sided_drain" | "price_markdown" | "unexplained";

export interface EvidencePoint { t: string; res: number | null; v1: number; v24: number; tx1: number; px: number | null; bb: number | null; qb: number | null }

export interface DivergenceAlert {
  pool: string; name: string; dex: string; base: string; quote: string;
  severity: "high" | "medium" | "low";
  score: number;
  cause: DivergenceCause;
  causeText: string;
  baseline: EvidencePoint;
  current: EvidencePoint;
  longBaseline: EvidencePoint | null;
  measures: {
    minutesApart: number;
    reserveChangePct: number;
    volume1hRatio: number | null;
    tx1hRatio: number | null;
    priceChangePct: number | null;
    kChangePct: number | null; // change of sqrt(base_balance * quote_balance)
    quoteBalanceChangePct: number | null;
    turnover1h: number | null; // 1h volume / current reserve
    longReserveChangePct: number | null;
    longVolume1hRatio: number | null;
  };
}

const toEv = (h: HistPoint): EvidencePoint => ({ t: h[0], res: h[1], v1: h[2], v24: h[3], tx1: h[4], px: h[5], bb: h[6], qb: h[7] });

/** Pick the stored point whose age before `now` is inside [min, max] minutes and closest to target. Strictly earlier points only (no look-ahead). */
export function pickBaseline(history: HistPoint[], nowIso: string, min: number, max: number, target: number): HistPoint | null {
  let best: HistPoint | null = null;
  let bestDist = Infinity;
  for (const h of history) {
    const age = minutesBetween(h[0], nowIso);
    if (age < min || age > max) continue;
    const d = Math.abs(age - target);
    if (d < bestDist) { best = h; bestDist = d; }
  }
  return best;
}

const ratio = (now: number, prev: number): number | null => (prev > 0 ? now / prev : now > 0 ? Infinity : null);

export function kInvariant(bb: number | null, qb: number | null): number | null {
  if (bb == null || qb == null || bb <= 0 || qb <= 0) return null;
  return Math.sqrt(bb * qb);
}

export function explainCause(kChangePct: number | null, quoteChangePct: number | null, priceChangePct: number | null): { cause: DivergenceCause; text: string } {
  const R = DIVERGENCE_RULES;
  if (kChangePct != null && kChangePct <= R.lpWithdrawalKPct)
    return { cause: "lp_withdrawal", text: `Token balances shrank on both sides: sqrt(base x quote) fell ${kChangePct.toFixed(1)}%. Swaps alone keep this roughly constant in constant-product pools, so liquidity was most likely withdrawn.` };
  if (quoteChangePct != null && quoteChangePct <= R.drainQuotePct)
    return { cause: "one_sided_drain", text: `The quote side (exit liquidity) fell ${quoteChangePct.toFixed(1)}% while total depth stayed similar: sellers are pulling the quote asset out of the pool.` };
  if (priceChangePct != null && priceChangePct <= -10)
    return { cause: "price_markdown", text: `Pool balances were broadly stable; the USD reserve fell mainly because the token price fell ${priceChangePct.toFixed(1)}%.` };
  return { cause: "unexplained", text: "Composition data was missing or inconclusive, so the cause of the reserve drop is not attributed." };
}

/**
 * LIQUIDITY DIVERGENCE: trading activity rises while pool liquidity weakens.
 * Uses only stored snapshots taken strictly before the current one as baselines.
 */
export function detectDivergence(current: PoolPoint, nowIso: string, history: HistPoint[]): DivergenceAlert | null {
  const R = DIVERGENCE_RULES;
  const prior = history.filter((h) => Date.parse(h[0]) < Date.parse(nowIso));
  const base = pickBaseline(prior, nowIso, R.baselineMinMinutes, R.baselineMaxMinutes, R.baselineTargetMinutes);
  if (!base) return null;
  const [, res0, v10, , tx10, px0, bb0, qb0] = base;
  if (res0 == null || res0 < R.minBaselineReserveUsd || current.res == null) return null;
  const reserveChangePct = pctChange(current.res, res0)!;
  if (reserveChangePct > R.reserveDropPct) return null;
  if (current.v1 < R.minCurrentVolume1hUsd) return null;
  const vr = ratio(current.v1, v10);
  const tr = ratio(current.tx1, tx10);
  const volumeRising = (vr != null && vr >= R.volumeRatio) || (tr != null && tr >= R.volumeRatio);
  if (!volumeRising) return null;

  const k0 = kInvariant(bb0, qb0);
  const k1 = kInvariant(current.bb, current.qb);
  const kChangePct = k0 && k1 ? pctChange(k1, k0) : null;
  const quoteBalanceChangePct = qb0 != null && current.qb != null ? pctChange(current.qb, qb0) : null;
  const priceChangePct = pctChange(current.px, px0);
  const { cause, text } = explainCause(kChangePct, quoteBalanceChangePct, priceChangePct);

  const long = pickBaseline(prior, nowIso, R.longMinMinutes, R.longMaxMinutes, R.longTargetMinutes);
  const turnover1h = current.res > 0 ? current.v1 / current.res : null;
  const volTerm = Math.min(Math.log2(Math.min(vr ?? tr ?? 1, 64)), 6); // 0..6
  const liqTerm = Math.min(-reserveChangePct / 10, 10); // 1.5..10
  const causeBonus = cause === "lp_withdrawal" ? 2 : cause === "one_sided_drain" ? 1.5 : 0;
  const score = Math.round((volTerm + liqTerm + causeBonus) * 10) / 10;
  const severity = score >= 9 ? "high" : score >= 5 ? "medium" : "low";
  return {
    pool: current.a, name: current.n, dex: current.dex, base: current.base, quote: current.quote,
    severity, score, cause, causeText: text,
    baseline: toEv(base),
    current: { t: nowIso, res: current.res, v1: current.v1, v24: current.v24, tx1: current.tx1, px: current.px, bb: current.bb, qb: current.qb },
    longBaseline: long ? toEv(long) : null,
    measures: {
      minutesApart: Math.round(minutesBetween(base[0], nowIso)),
      reserveChangePct, volume1hRatio: vr, tx1hRatio: tr, priceChangePct, kChangePct, quoteBalanceChangePct, turnover1h,
      longReserveChangePct: long ? pctChange(current.res, long[1]) : null,
      longVolume1hRatio: long ? ratio(current.v1, long[2]) : null,
    },
  };
}
