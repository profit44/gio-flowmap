import { getLatest } from "@/lib/data";
import { AlertCard } from "@/components/AlertCard";
import { Coverage } from "@/components/Bits";
import { DIVERGENCE_RULES as R } from "@/lib/engine/divergence";
import { fmtUtc } from "@/lib/format";

export const revalidate = 300;
export const metadata = { title: "Liquidity Divergence Alerts · GIO Flowmap" };

export default async function Alerts() {
  const v = await getLatest();
  if (!v) return <div className="notice">Snapshot log unreachable.</div>;
  return (
    <>
      <h1>Liquidity Divergence Alerts</h1>
      <p className="lead">A pool is flagged when its trailing-1h volume (or trade count) is at least {R.volumeRatio}x the value recorded ~1h earlier while its liquidity fell at least {Math.abs(R.reserveDropPct)}%. Rising activity on a shrinking pool means more price impact and weaker exit liquidity for everyone still in it. Token balances in the pool are used to explain why the liquidity fell.</p>
      <Coverage c={v.coverage} />
      <p className="small muted">Snapshot {fmtUtc(v.t)} · {v.alerts.length} alert(s) · baselines are earlier stored snapshots only (no look-ahead).</p>
      {v.alerts.length ? <div className="grid">{v.alerts.map((a) => <AlertCard key={a.pool} a={a} full />)}</div> : <div className="card small">No pool meets the rule in this snapshot.</div>}
    </>
  );
}
