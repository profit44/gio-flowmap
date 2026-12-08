import type { CohortEntry, HistPoint, PoolPoint, Snapshot, CategoryPoint } from "./types";
import { detectDivergence, type DivergenceAlert } from "./engine/divergence";
import { scoreVolumeQuality, summarizeQuality, type QualityResult, type QualitySummary } from "./engine/quality";
import { aggregate, shareShifts, familyOf, type Aggregate, type Bucket, type ShareShift } from "./engine/migration";
import { sectorRotation, narrativeMomentum, type SectorRow, type NarrativeMomentum } from "./engine/sectors";
import { detectRegime, solTrend, type Regime } from "./engine/regime";
import { survivalTable, type SurvivalRow } from "./engine/survival";
import { pickBaseline } from "./engine/divergence";
import type { OnchainCheck } from "./solana/rpc";
import type { Claim, Report } from "./report";
import { fmtPct, fmtUsd, pctChange } from "./format";

export const METHOD_VERSION = "flowmap-method-1.0";
export const HISTORY_CAP = 96; // points per pool (about 4 days hourly)

export interface PoolState { meta: Pick<PoolPoint, "n" | "dex" | "base" | "quote" | "bs" | "qs" | "created">; lastSeen: string; h: HistPoint[] }
export interface SeriesPoint { t: string; totals: Bucket; byFamily: Bucket[]; byQuote: Bucket[]; regime: string; divergences: number; suspectShare: number; tracked: number }
export interface StoreState { pools: Record<string, PoolState>; series: SeriesPoint[]; cohorts: CohortEntry[]; categoryHistory: { t: string; cats: CategoryPoint[] }[]; snapshots: string[] }

export const emptyState = (): StoreState => ({ pools: {}, series: [], cohorts: [], categoryHistory: [], snapshots: [] });

export interface MigrationView { baselineT: string | null; baselineLabel: string; comparedPools: number; family: ShareShift[]; quote: ShareShift[]; now: Aggregate }
export interface PoolRow { a: string; n: string; dex: string; family: string; res: number | null; v1: number; v24: number; tx24: number; ut24: number; pc24: number | null; tier: QualityResult["tier"]; score: number; points: number }
export interface LatestView {
  v: 1; t: string; methodVersion: string; reportId: string;
  coverage: { snapshots: number; firstT: string | null; lastT: string; hoursSpan: number; trackedPools: number; poolsWithBaseline: number; cohorts: number };
  regime: Regime; alerts: (DivergenceAlert & { tier?: string; onchain?: OnchainCheck | null })[];
  quality: { summary: QualitySummary; flagged: (QualityResult & { v24: number; res: number | null; onchain?: OnchainCheck | null })[] };
  migration: MigrationView; sectors: SectorRow[]; narratives: NarrativeMomentum[]; survival: SurvivalRow[];
  pools: PoolRow[]; series: SeriesPoint[];
  sol: { last: number | null; sol7dPct: number | null; sol30dPct: number | null };
  sources: { endpoint: string; fetchedAt: string; status: number }[]; creditsUsed: number;
}

export const toHist = (p: PoolPoint, t: string): HistPoint => [t, p.res, p.v1, p.v24, p.tx1, p.px, p.bb, p.qb, p.ut1];

/** Merge the new snapshot into state. History is append-only; nothing is ever backfilled. */
export function mergeSnapshot(state: StoreState, snap: Snapshot): StoreState {
  const pools = { ...state.pools };
  for (const p of snap.pools) {
    const prev = pools[p.a];
    const h = [...(prev?.h ?? []).filter((x) => x[0] !== snap.t), toHist(p, snap.t)].slice(-HISTORY_CAP);
    pools[p.a] = { meta: { n: p.n, dex: p.dex, base: p.base, quote: p.quote, bs: p.bs, qs: p.qs, created: p.created }, lastSeen: snap.t, h };
  }
  // prune pools not seen for 48h
  for (const [a, s] of Object.entries(pools)) if (Date.parse(snap.t) - Date.parse(s.lastSeen) > 48 * 3600e3) delete pools[a];
  const categoryHistory = [...state.categoryHistory, { t: snap.t, cats: snap.categories }].slice(-72);
  const snapshots = [...state.snapshots.filter((s) => s !== snap.t), snap.t].slice(-2000);
  return { ...state, pools, categoryHistory, snapshots };
}

export function computeView(prevState: StoreState, snap: Snapshot, onchain: Record<string, OnchainCheck | null> = {}): { view: LatestView; state: StoreState; report: Report } {
  const t = snap.t;
  // 1. Divergence uses ONLY history recorded before this snapshot.
  const quality = snap.pools.map(scoreVolumeQuality);
  const qByPool = new Map(quality.map((q) => [q.pool, q]));
  const alerts = snap.pools
    .map((p) => detectDivergence(p, t, prevState.pools[p.a]?.h ?? []))
    .filter((a): a is DivergenceAlert => a != null)
    .sort((a, b) => b.score - a.score)
    .map((a) => ({ ...a, tier: qByPool.get(a.pool)?.tier, onchain: onchain[a.pool] ?? null }));
  const poolsWithBaseline = snap.pools.filter((p) => pickBaseline(prevState.pools[p.a]?.h ?? [], t, 40, 180, 60)).length;

  const qSummary = summarizeQuality(snap.pools, quality);
  const byA = new Map(snap.pools.map((p) => [p.a, p]));
  const flagged = quality.filter((q) => q.flags.length).sort((a, b) => (byA.get(b.pool)!.v24 - byA.get(a.pool)!.v24)).slice(0, 40)
    .map((q) => ({ ...q, v24: byA.get(q.pool)!.v24, res: byA.get(q.pool)!.res, onchain: onchain[q.pool] ?? null }));

  // 2. Migration over the same pools at both times. Suspect-volume pools are excluded.
  const clean = snap.pools.filter((p) => qByPool.get(p.a)?.tier !== "suspect");
  const nowAgg = aggregate(t, clean);
  let baselineT: string | null = null, label = "No earlier snapshot yet";
  const pairs: { now: PoolPoint; prev: HistPoint }[] = [];
  const firstT = prevState.snapshots[0] ?? null;
  const target = (() => {
    const cands = prevState.snapshots.map((s) => ({ s, age: (Date.parse(t) - Date.parse(s)) / 3600e3 })).filter((x) => x.age >= 0.66);
    const day = cands.filter((x) => x.age >= 12 && x.age <= 36).sort((a, b) => Math.abs(a.age - 24) - Math.abs(b.age - 24))[0];
    if (day) return { s: day.s, label: "about 24h earlier" };
    const earliest = cands.sort((a, b) => b.age - a.age)[0];
    return earliest ? { s: earliest.s, label: `earliest snapshot (${earliest.age.toFixed(1)}h earlier; <24h of history so far)` } : null;
  })();
  if (target) {
    baselineT = target.s; label = target.label;
    for (const p of clean) { const h = prevState.pools[p.a]?.h.find((x) => x[0] === target.s); if (h) pairs.push({ now: p, prev: h }); }
  }
  const mk = (pts: { a: PoolPoint; res: number | null; v1: number }[], keyOf: (p: PoolPoint) => string): Bucket[] => {
    const m = new Map<string, Bucket>();
    for (const x of pts) { const k = keyOf(x.a); const b = m.get(k) ?? { key: k, res: 0, v24: 0, v1: 0, pools: 0 }; b.res += x.res ?? 0; b.v1 += x.v1; b.pools++; m.set(k, b); }
    return [...m.values()];
  };
  const qg = (p: PoolPoint) => { const s = p.qs.toUpperCase(); return s === "SOL" || s === "WSOL" ? "SOL" : s === "USDC" ? "USDC" : s === "USDT" ? "USDT" : "Other"; };
  const famNow = mk(pairs.map((x) => ({ a: x.now, res: x.now.res, v1: x.now.v1 })), (p) => familyOf(p.dex));
  const famPrev = mk(pairs.map((x) => ({ a: x.now, res: x.prev[1], v1: x.prev[2] })), (p) => familyOf(p.dex));
  const qNow = mk(pairs.map((x) => ({ a: x.now, res: x.now.res, v1: x.now.v1 })), qg);
  const qPrev = mk(pairs.map((x) => ({ a: x.now, res: x.prev[1], v1: x.prev[2] })), qg);
  const migration: MigrationView = { baselineT, baselineLabel: label, comparedPools: pairs.length, family: pairs.length ? shareShifts(famNow, famPrev) : [], quote: pairs.length ? shareShifts(qNow, qPrev) : [], now: nowAgg };

  // 3. Sectors: compare with category snapshot ~24h earlier (or earliest).
  const catBase = (() => {
    const c = prevState.categoryHistory.map((x) => ({ ...x, age: (Date.parse(t) - Date.parse(x.t)) / 3600e3 })).filter((x) => x.age >= 0.66);
    return c.filter((x) => x.age >= 12 && x.age <= 36).sort((a, b) => Math.abs(a.age - 24) - Math.abs(b.age - 24))[0] ?? c.sort((a, b) => b.age - a.age)[0] ?? null;
  })();
  const sectors = sectorRotation(snap.categories, catBase?.cats ?? null, catBase?.t ?? null);
  const narratives = narrativeMomentum(snap.narratives).slice(0, 20);

  // 4. Regime.
  const st = solTrend(snap.solDaily);
  const prevSeries = prevState.series[prevState.series.length - 1];
  const sameNow = pairs.length ? null : null; void sameNow;
  // flow inputs: same pools at the previous snapshot
  const prevT = prevState.snapshots[prevState.snapshots.length - 1];
  let uRes = 0, uResPrev = 0, uV1 = 0, uV1Prev = 0, matched = 0;
  if (prevT) for (const p of clean) { const h = prevState.pools[p.a]?.h.find((x) => x[0] === prevT); if (h && h[1] != null && p.res != null) { uRes += p.res; uResPrev += h[1]; uV1 += p.v1; uV1Prev += h[2]; matched++; } }
  const meme = snap.categories.find((c) => c.id === "solana-meme-coins");
  const regime = detectRegime({
    sol7dPct: st.sol7dPct, sol30dPct: st.sol30dPct, solAbove20dAvg: st.solAbove20dAvg, globalMcap24Pct: snap.global.mcapChange24, memeMcap24Pct: meme?.mcap24 ?? null,
    universeRes: matched ? uRes : null, universeResPrev: matched ? uResPrev : null, universeV1: matched ? uV1 : null, universeV1Prev: matched ? uV1Prev : null,
    divergenceCount: alerts.length, suspectVolumeShare: qSummary.suspectShare,
  });
  void prevSeries;

  // 5. State update (after detection, so the current snapshot never serves as its own baseline).
  let state = mergeSnapshot(prevState, snap);
  const seriesPoint: SeriesPoint = { t, totals: nowAgg.totals, byFamily: nowAgg.byFamily.slice(0, 12), byQuote: nowAgg.byQuote, regime: regime.label, divergences: alerts.length, suspectShare: qSummary.suspectShare, tracked: snap.pools.length };
  state = { ...state, series: [...state.series.filter((s) => s.t !== t), seriesPoint].slice(-24 * 30), cohorts: prevState.cohorts };
  const survival = survivalTable(state.cohorts);

  const snapshots = state.snapshots.length;
  const hoursSpan = firstT ? (Date.parse(t) - Date.parse(state.snapshots[0])) / 3600e3 : 0;
  const reportId = "fm-" + t.slice(0, 13).replace(/[-:T]/g, "");
  const pools: PoolRow[] = snap.pools.map((p) => ({ a: p.a, n: p.n, dex: p.dex, family: familyOf(p.dex), res: p.res, v1: p.v1, v24: p.v24, tx24: p.tx24, ut24: p.ut24, pc24: p.pc24, tier: qByPool.get(p.a)!.tier, score: qByPool.get(p.a)!.score, points: state.pools[p.a]?.h.length ?? 1 })).sort((a, b) => b.v24 - a.v24);
  const sources = snap.sources.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.fetchedAt, status: s.status }));
  const view: LatestView = {
    v: 1, t, methodVersion: METHOD_VERSION, reportId,
    coverage: { snapshots, firstT: state.snapshots[0] ?? t, lastT: t, hoursSpan: Math.round(hoursSpan * 10) / 10, trackedPools: snap.pools.length, poolsWithBaseline, cohorts: state.cohorts.length },
    regime, alerts: alerts.slice(0, 50), quality: { summary: qSummary, flagged }, migration, sectors, narratives, survival, pools, series: state.series.slice(-24 * 7),
    sol: { last: st.last, sol7dPct: st.sol7dPct, sol30dPct: st.sol30dPct }, sources, creditsUsed: snap.sources.filter((s) => !s.cached).length,
  };
  const report = buildReport(view);
  return { view, state, report };
}

export function buildReport(v: LatestView): Report {
  const claims: Claim[] = [];
  claims.push({ id: "coverage", kind: "coverage", text: `This report uses ${v.coverage.snapshots} stored snapshot(s) collected by GIO Flowmap from ${v.coverage.firstT} to ${v.coverage.lastT} (${v.coverage.hoursSpan}h). ${v.coverage.poolsWithBaseline} of ${v.coverage.trackedPools} tracked pools had a 40–180 min baseline for divergence checks.`, evidence: { ...v.coverage } });
  for (const a of v.alerts.slice(0, 5)) {
    claims.push({ id: "div-" + a.pool, kind: "divergence", text: `${a.name} (${familyOf(a.dex)}): 1h volume ${a.measures.volume1hRatio != null && Number.isFinite(a.measures.volume1hRatio) ? a.measures.volume1hRatio.toFixed(1) + "x" : "up"} (${fmtUsd(a.baseline.v1)} → ${fmtUsd(a.current.v1)}) while liquidity moved ${fmtPct(a.measures.reserveChangePct)} (${fmtUsd(a.baseline.res)} → ${fmtUsd(a.current.res)}) between ${a.baseline.t} and ${a.current.t}. ${a.causeText}`, evidence: { pool: a.pool, baseline: a.baseline, current: a.current, measures: a.measures, onchain: a.onchain ?? null, severity: a.severity } });
  }
  const s = v.quality.summary;
  if (s.totalV24 > 0) {
    const top = v.quality.flagged[0];
    claims.push({ id: "quality", kind: "quality", text: `${(s.suspectShare * 100).toFixed(1)}% of the ${fmtUsd(s.totalV24)} 24h volume across ${s.pools} tracked Solana pools scores "suspect" on volume quality; only ${(s.organicShare * 100).toFixed(1)}% scores "organic".${top ? ` Largest flagged pool: ${top.name} (${fmtUsd(top.v24)} 24h volume, ${fmtUsd(top.res)} liquidity): ${top.flags.map((f) => f.text).join(" ")}` : ""}`, evidence: { summary: s, top: top ?? null } });
  }
  const mig = v.migration.family.filter((x) => x.resNow + x.resPrev > 50_000)[0];
  if (mig && v.migration.baselineT) claims.push({ id: "migration", kind: "migration", text: `Across ${v.migration.comparedPools} pools present in both snapshots (vs ${v.migration.baselineLabel}), ${mig.key} moved ${mig.v1ShiftPp >= 0 ? "+" : ""}${mig.v1ShiftPp.toFixed(1)} pp in share of 1h volume and ${mig.resShiftPp >= 0 ? "+" : ""}${mig.resShiftPp.toFixed(1)} pp in share of liquidity.`, evidence: { baselineT: v.migration.baselineT, row: mig } });
  const sec = v.sectors.filter((x) => x.mcap24 != null).sort((a, b) => Math.abs(b.mcap24!) - Math.abs(a.mcap24!))[0];
  if (sec) claims.push({ id: "sector", kind: "sector", text: `Largest 24h sector move among tracked Solana ecosystems: ${sec.name} ${fmtPct(sec.mcap24)} market cap (${fmtUsd(sec.mcap)}; 24h volume ${fmtUsd(sec.vol24)}).`, evidence: { ...sec } });
  claims.push({ id: "regime", kind: "regime", text: `Market regime: ${v.regime.label} (confidence ${v.regime.confidence}). Inputs: ${v.regime.reasons.join("; ")}.`, evidence: { votes: v.regime.votes, inputs: v.regime.inputs } });
  const all24 = v.survival.find((r) => r.dex === "ALL" && r.horizon === "h1");
  if (all24 && all24.n >= 10) claims.push({ id: "survival", kind: "survival", text: `Of ${all24.n} sampled launchpad pools checked about 1h after creation, ${((all24.survivalRate ?? 0) * 100).toFixed(0)}% were still active or had migrated to an AMM (95% CI ${(all24.ci![0] * 100).toFixed(0)}–${(all24.ci![1] * 100).toFixed(0)}%).`, evidence: { ...all24 } });
  return {
    id: v.reportId, t: v.t, title: `Solana Liquidity Flow Report ${v.t.slice(0, 13).replace("T", " ")}:00 UTC`, methodVersion: v.methodVersion,
    coverage: { snapshots: v.coverage.snapshots, firstT: v.coverage.firstT, lastT: v.coverage.lastT, hoursSpan: v.coverage.hoursSpan },
    claims, sources: v.sources, disclaimer: "Research output, not financial advice. Heuristic flags describe measurements, not intent. Data: CoinGecko API (onchain/GeckoTerminal endpoints) and Solana mainnet RPC.",
  };
}

export { pctChange };
