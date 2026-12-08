import { getLatest } from "@/lib/data";
import { Coverage } from "@/components/Bits";
import { LineChart, Legend, PALETTE, ShareBar } from "@/components/Charts";
import { fmtUsd, fmtUtc } from "@/lib/format";

export const revalidate = 300;
export const metadata = { title: "Liquidity Migration · GIO Flowmap" };

export default async function Migration() {
  const v = await getLatest();
  if (!v) return <div className="notice">Snapshot log unreachable.</div>;
  const fams = v.migration.now.byFamily.slice(0, 6).map((b) => b.key);
  const series = fams.map((k, i) => ({ name: k, color: PALETTE[i], points: v.series.map((s) => { const tot = s.byFamily.reduce((a, b) => a + b.v1, 0) || 1; const b = s.byFamily.find((x) => x.key === k); return { x: Date.parse(s.t), y: b ? (b.v1 / tot) * 100 : 0 }; }) }));
  const pp = (n: number) => (n >= 0 ? "+" : "") + n.toFixed(1) + " pp";
  return (
    <>
      <h1>Liquidity Migration</h1>
      <p className="lead">Which venues and quote assets are gaining or losing Solana liquidity and trading flow. Shifts are measured on the <b>same pools</b> at both times, so a pool entering or leaving the tracked set cannot fake a migration. Suspect-volume pools are excluded.</p>
      <Coverage c={v.coverage} />
      <div className="grid g2" style={{ marginTop: 14 }}>
        <div className="card"><h3>Liquidity share by venue, now</h3><ShareBar parts={v.migration.now.byFamily.slice(0, 8).map((b) => ({ key: b.key, value: b.res }))} /></div>
        <div className="card"><h3>1h volume share by quote asset, now</h3><ShareBar parts={v.migration.now.byQuote.map((b) => ({ key: b.key, value: b.v1 }))} /></div>
      </div>
      <h2>Share shift vs {v.migration.baselineLabel}</h2>
      {v.migration.baselineT ? (
        <div className="card tablewrap"><p className="small muted">Baseline {fmtUtc(v.migration.baselineT)} → now {fmtUtc(v.t)}, {v.migration.comparedPools} pools present in both.</p><table>
          <thead><tr><th>Venue</th><th className="num">Liquidity then</th><th className="num">Liquidity now</th><th className="num">Liquidity share shift</th><th className="num">1h volume share then → now</th><th className="num">Shift</th></tr></thead>
          <tbody>{v.migration.family.map((f) => <tr key={f.key}><td>{f.key}</td><td className="num">{fmtUsd(f.resPrev)}</td><td className="num">{fmtUsd(f.resNow)}</td><td className={"num " + (f.resShiftPp >= 0 ? "up" : "down")}>{pp(f.resShiftPp)}</td><td className="num">{f.v1SharePrev.toFixed(1)}% → {f.v1ShareNow.toFixed(1)}%</td><td className={"num " + (f.v1ShiftPp >= 0 ? "up" : "down")}>{pp(f.v1ShiftPp)}</td></tr>)}</tbody>
        </table>
        <h3 style={{ marginTop: 14 }}>By quote asset</h3>
        <table><tbody>{v.migration.quote.map((f) => <tr key={f.key}><td>{f.key}</td><td className="num">liquidity {pp(f.resShiftPp)}</td><td className="num">1h volume {pp(f.v1ShiftPp)}</td></tr>)}</tbody></table></div>
      ) : <div className="card small muted">A second hourly snapshot is needed before shifts can be measured.</div>}
      <h2>Share of tracked 1h volume by venue, per snapshot</h2>
      <div className="card"><Legend items={series} /><LineChart series={series} yFormat={(y) => y.toFixed(0) + "%"} title="venue share over time" /></div>
    </>
  );
}
