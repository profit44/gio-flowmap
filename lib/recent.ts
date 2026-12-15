import "server-only";
import { getReport, getReportIndex } from "./data";

export interface RecentDivergence {
  reportId: string;
  snapshotT: string;
  pool: string;
  name: string;
  severity: string | null;
  baselineT: string | null;
  currentT: string | null;
  baselineRes: number | null;
  currentRes: number | null;
  baselineV1: number | null;
  currentV1: number | null;
  minutesApart: number | null;
  reserveChangePct: number | null;
  volume1hRatio: number | null;
  tx1hRatio: number | null;
}

export interface RecentDivergenceResult {
  rows: RecentDivergence[];
  reportsChecked: number;
  reportsRequested: number;
  firstReportT: string | null;
  lastReportT: string | null;
}

/**
 * Past Liquidity Divergence Alerts, read back from the published hourly evidence reports.
 * Each report lists up to 5 alerts (the highest scores) from that snapshot, so this is a
 * record of what was published, not a re-computation. Nothing here is generated or backfilled.
 */
export async function getRecentDivergences(reportCount = 24): Promise<RecentDivergenceResult | null> {
  const idx = await getReportIndex();
  if (!idx) return null;
  const pick = [...idx].sort((a, b) => Date.parse(b.t) - Date.parse(a.t)).slice(0, reportCount);
  const reports = await Promise.all(pick.map((r) => getReport(r.id)));
  const rows: RecentDivergence[] = [];
  let checked = 0;
  reports.forEach((rep, i) => {
    if (!rep) return;
    checked++;
    for (const c of rep.claims ?? []) {
      if (c.kind !== "divergence") continue;
      const e = (c.evidence ?? {}) as Record<string, any>;
      const m = (e.measures ?? {}) as Record<string, number | null>;
      const pool = typeof e.pool === "string" ? e.pool : c.id.replace(/^div-/, "");
      rows.push({
        reportId: pick[i].id,
        snapshotT: rep.t,
        pool,
        name: c.text.split(":")[0]?.trim() || pool,
        severity: typeof e.severity === "string" ? e.severity : null,
        baselineT: e.baseline?.t ?? null,
        currentT: e.current?.t ?? rep.t,
        baselineRes: e.baseline?.res ?? null,
        currentRes: e.current?.res ?? null,
        baselineV1: e.baseline?.v1 ?? null,
        currentV1: e.current?.v1 ?? null,
        minutesApart: m.minutesApart ?? null,
        reserveChangePct: m.reserveChangePct ?? null,
        volume1hRatio: m.volume1hRatio ?? null,
        tx1hRatio: m.tx1hRatio ?? null,
      });
    }
  });
  rows.sort((a, b) => Date.parse(b.snapshotT) - Date.parse(a.snapshotT));
  const ts = pick.map((r) => r.t);
  return { rows, reportsChecked: checked, reportsRequested: pick.length, firstReportT: ts.length ? ts[ts.length - 1] : null, lastReportT: ts.length ? ts[0] : null };
}
