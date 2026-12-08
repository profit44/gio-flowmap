export interface RegimeInputs {
  sol7dPct: number | null; sol30dPct: number | null; solAbove20dAvg: boolean | null;
  globalMcap24Pct: number | null; memeMcap24Pct: number | null;
  universeRes: number | null; universeResPrev: number | null; universeV1: number | null; universeV1Prev: number | null;
  divergenceCount: number; suspectVolumeShare: number | null;
}
export type RegimeLabel = "Risk-on expansion" | "Speculative churn" | "Risk-off contraction" | "Liquidity rebuild" | "Neutral / range";
export interface Regime { label: RegimeLabel; confidence: "low" | "medium" | "high"; reasons: string[]; inputs: RegimeInputs; votes: Record<string, number> }

const pct = (a: number | null, b: number | null) => (a != null && b != null && b !== 0 ? ((a - b) / b) * 100 : null);

/**
 * Rule-based market regime for Solana's long tail. Every rule is printed with the values it used, so a reader can audit it.
 * Trend votes come from SOL price history (CoinGecko /coins/solana/market_chart); flow votes come from our own pool snapshots.
 */
export function detectRegime(i: RegimeInputs): Regime {
  const reasons: string[] = [];
  let trend = 0, flow = 0, churn = 0;
  if (i.sol7dPct != null) { trend += i.sol7dPct > 3 ? 1 : i.sol7dPct < -3 ? -1 : 0; reasons.push(`SOL 7d: ${i.sol7dPct.toFixed(1)}%`); }
  if (i.solAbove20dAvg != null) { trend += i.solAbove20dAvg ? 1 : -1; reasons.push(`SOL is ${i.solAbove20dAvg ? "above" : "below"} its 20-day average`); }
  if (i.memeMcap24Pct != null) { trend += i.memeMcap24Pct > 2 ? 1 : i.memeMcap24Pct < -2 ? -1 : 0; reasons.push(`Solana meme sector market cap 24h: ${i.memeMcap24Pct.toFixed(1)}%`); }
  const resChg = pct(i.universeRes, i.universeResPrev), volChg = pct(i.universeV1, i.universeV1Prev);
  if (resChg != null) { flow += resChg > 2 ? 1 : resChg < -2 ? -1 : 0; reasons.push(`Tracked-pool liquidity vs previous snapshot: ${resChg.toFixed(1)}%`); }
  if (volChg != null) { reasons.push(`Tracked-pool 1h volume vs previous snapshot: ${volChg.toFixed(1)}%`); if (volChg > 10 && (resChg ?? 0) < 0) churn += 1; }
  if (i.divergenceCount >= 3) { churn += 1; reasons.push(`${i.divergenceCount} pools show liquidity divergence right now`); }
  if (i.suspectVolumeShare != null && i.suspectVolumeShare > 0.3) { churn += 1; reasons.push(`${(i.suspectVolumeShare * 100).toFixed(0)}% of tracked 24h volume scores as suspect quality`); }

  let label: RegimeLabel = "Neutral / range";
  if (churn >= 2 || (churn >= 1 && flow < 0 && trend >= 0)) label = "Speculative churn";
  else if (trend >= 2 && flow >= 0) label = "Risk-on expansion";
  else if (trend <= -2 && flow <= 0) label = "Risk-off contraction";
  else if (flow > 0 && trend <= 0) label = "Liquidity rebuild";
  const strength = Math.abs(trend) + Math.abs(flow) + churn;
  const haveFlow = resChg != null;
  const confidence = !haveFlow ? "low" : strength >= 4 ? "high" : strength >= 2 ? "medium" : "low";
  if (!haveFlow) reasons.push("Only one snapshot available so far, so flow votes are missing (confidence capped at low)");
  return { label, confidence, reasons, inputs: i, votes: { trend, flow, churn } };
}

export function solTrend(daily: [number, number][]): { sol7dPct: number | null; sol30dPct: number | null; solAbove20dAvg: boolean | null; last: number | null } {
  if (!daily?.length) return { sol7dPct: null, sol30dPct: null, solAbove20dAvg: null, last: null };
  const last = daily[daily.length - 1][1];
  const at = (daysBack: number) => { const t = daily[daily.length - 1][0] - daysBack * 86400000; let best = daily[0]; for (const d of daily) if (Math.abs(d[0] - t) < Math.abs(best[0] - t)) best = d; return best[1]; };
  const last20 = daily.slice(-21, -1).map((d) => d[1]);
  const avg20 = last20.length >= 15 ? last20.reduce((s, x) => s + x, 0) / last20.length : null;
  return { sol7dPct: ((last - at(7)) / at(7)) * 100, sol30dPct: daily.length >= 25 ? ((last - daily[0][1]) / daily[0][1]) * 100 : null, solAbove20dAvg: avg20 == null ? null : last > avg20, last };
}
