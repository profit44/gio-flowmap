import { getLatest } from "@/lib/data";
import { fmtUsd, fmtPct, fmtUtc } from "@/lib/format";

export const revalidate = 300;
export const metadata = { title: "Flowmap divergence widget" };

/** Embeddable widget: <iframe src="https://<host>/embed/divergence" width="420" height="360"></iframe> */
export default async function Embed() {
  const v = await getLatest();
  if (!v) return <p className="small">Data unavailable.</p>;
  return (
    <div className="card" style={{ maxWidth: 440 }}>
      <div className="label">GIO Flowmap · Liquidity Divergence · {fmtUtc(v.t)}</div>
      <div className="small" style={{ margin: "4px 0 8px" }}>Regime: <b>{v.regime.label}</b> · {(v.quality.summary.suspectShare * 100).toFixed(0)}% of headline volume suspect</div>
      {v.alerts.length ? <table><tbody>{v.alerts.slice(0, 5).map((a) => <tr key={a.pool}><td><a href={`/pool/${a.pool}`} target="_top">{a.name}</a></td><td className="num down">liq {fmtPct(a.measures.reserveChangePct, 0)}</td><td className="num up">vol {a.measures.volume1hRatio != null && Number.isFinite(a.measures.volume1hRatio) ? a.measures.volume1hRatio.toFixed(1) + "x" : "new"}</td><td className="num">{fmtUsd(a.current.res)}</td></tr>)}</tbody></table> : <p className="small muted">No divergence this hour.{(() => { const l = v.series.slice(-24); const n = l.reduce((a, s) => a + s.divergences, 0); return n ? <> {n} alert(s) were raised across the previous {l.length} snapshots; <a href="/alerts" target="_top">see recent alerts</a>.</> : null; })()}</p>}
      <div className="tiny muted" style={{ marginTop: 6 }}>Data: CoinGecko API · Solana</div>
    </div>
  );
}
