import { getLatest } from "@/lib/data";
import { getRecentDivergences } from "@/lib/recent";
import { AlertCard } from "@/components/AlertCard";
import { RecentAlerts } from "@/components/RecentAlerts";
import { Coverage } from "@/components/Bits";
import { DIVERGENCE_RULES as R } from "@/lib/engine/divergence";
import { fmtUtc } from "@/lib/format";

export const revalidate = 300;
export const metadata = { title: "Liquidity Divergence Alerts · GIO Flowmap" };

export default async function Alerts() {
  const [v, recent] = await Promise.all([getLatest(), getRecentDivergences(24)]);
  if (!v) return <div className="notice">Snapshot log unreachable.</div>;
  const last24 = v.series.slice(-24);
  const withAlerts = last24.filter((s) => s.divergences > 0).length;
  const total = last24.reduce((n, s) => n + s.divergences, 0);
  return (
    <>
      <h1>Liquidity Divergence Alerts</h1>
      <p className="lead">A pool is flagged when its trailing-1h volume (or trade count) is at least {R.volumeRatio}x the value recorded ~1h earlier while its liquidity fell at least {Math.abs(R.reserveDropPct)}%. Rising activity on a shrinking pool means more price impact and weaker exit liquidity for everyone still in it. Token balances in the pool are used to explain why the liquidity fell.</p>
      <Coverage c={v.coverage} />
      <p className="small muted">Snapshot {fmtUtc(v.t)} · {v.alerts.length} alert(s) · baselines are earlier stored snapshots only (no look-ahead).</p>
      {v.alerts.length ? <div className="grid">{v.alerts.map((a) => <AlertCard key={a.pool} a={a} full />)}</div> : <div className="card small">No pool meets the rule in this snapshot. {v.coverage.poolsWithBaseline > 0 ? <>{v.coverage.poolsWithBaseline} of {v.coverage.trackedPools} tracked pools had a valid 40–180 min baseline, so this is a real result for this hour, not missing data.</> : null} Earlier alerts are listed below.</div>}

      <h2>Recent alerts from earlier snapshots</h2>
      <p className="small muted">Over the last {last24.length} snapshots, {withAlerts} snapshot(s) produced at least one alert ({total} alert(s) in total, counted when each snapshot was collected).</p>
      <RecentAlerts r={recent} excludeReportId={v.reportId} />
    </>
  );
}
