import Link from "next/link";
import type { RecentDivergenceResult } from "@/lib/recent";
import { fmtUsd, fmtPct, fmtUtc } from "@/lib/format";
import { Sev } from "./Bits";

const x = (v: number | null) => (v == null ? "n/a" : Number.isFinite(v) ? v.toFixed(1) + "x" : "new");

/** Table of past alerts taken from the published hourly reports. */
export function RecentAlerts({ r, limit, excludeReportId }: { r: RecentDivergenceResult | null; limit?: number; excludeReportId?: string }) {
  if (!r) return <div className="card small muted">The published report log could not be read right now, so earlier alerts cannot be listed.</div>;
  const all = excludeReportId ? r.rows.filter((a) => a.reportId !== excludeReportId) : r.rows;
  const rows = limit ? all.slice(0, limit) : all;
  return (
    <>
      <p className="small muted">
        {all.length} alert(s) published in the last {r.reportsChecked} hourly report(s){excludeReportId ? " (the current snapshot is shown above and not repeated here)" : ""}
        {r.firstReportT && r.lastReportT ? <> ({fmtUtc(r.firstReportT)} to {fmtUtc(r.lastReportT)})</> : null}. Each report lists up to 5 alerts from its snapshot (the highest scores), with the exact measurements, and its hash is anchored on Solana devnet.
      </p>
      {rows.length ? (
        <div className="tablewrap"><table>
          <thead><tr><th>Snapshot (UTC)</th><th>Pool</th><th>Severity</th><th className="num">1h volume</th><th className="num">1h trades</th><th className="num">Liquidity</th><th className="num">Apart</th><th>Report</th></tr></thead>
          <tbody>{rows.map((a) => (
            <tr key={a.reportId + a.pool}>
              <td className="mono">{fmtUtc(a.snapshotT)}</td>
              <td><Link href={`/pool/${a.pool}`}>{a.name}</Link></td>
              <td>{a.severity ? <Sev s={a.severity} /> : <span className="muted">n/a</span>}</td>
              <td className="num"><span className={(a.volume1hRatio ?? 0) >= 1.5 ? "up" : "muted"}>{x(a.volume1hRatio)}</span> <span className="muted tiny">{fmtUsd(a.baselineV1)} → {fmtUsd(a.currentV1)}</span></td>
              <td className="num"><span className={(a.tx1hRatio ?? 0) >= 1.5 ? "up" : "muted"}>{x(a.tx1hRatio)}</span></td>
              <td className="num"><span className="down">{fmtPct(a.reserveChangePct)}</span> <span className="muted tiny">{fmtUsd(a.baselineRes)} → {fmtUsd(a.currentRes)}</span></td>
              <td className="num">{a.minutesApart != null ? a.minutesApart + " min" : "n/a"}</td>
              <td><Link href={`/reports/${a.reportId}`}>{a.reportId}</Link></td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <div className="card small">No alert was published in these reports.</div>}
      {limit && all.length > limit ? <p className="small"><Link href="/alerts">All {all.length} recent alerts →</Link></p> : null}
    </>
  );
}
