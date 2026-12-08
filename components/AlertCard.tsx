import Link from "next/link";
import type { LatestView } from "@/lib/pipeline";
import { fmtUsd, fmtPct, fmtUtc } from "@/lib/format";
import { familyOf } from "@/lib/engine/migration";
import { Sev, Tier } from "./Bits";

type A = LatestView["alerts"][number];
const x = (v: number | null) => (v == null ? "n/a" : Number.isFinite(v) ? v.toFixed(1) + "x" : "new");

export function AlertCard({ a, full = false }: { a: A; full?: boolean }) {
  const m = a.measures;
  return (
    <div className="card">
      <div className="row spread"><h3><Link href={`/pool/${a.pool}`}>{a.name}</Link> <span className="muted small">· {familyOf(a.dex)}</span></h3><div className="row"><Sev s={a.severity} /><Tier t={a.tier} /></div></div>
      <p className="small" style={{ margin: "4px 0 8px" }}>1h volume <b className="up">{x(m.volume1hRatio)}</b> ({fmtUsd(a.baseline.v1)} → {fmtUsd(a.current.v1)}) while liquidity <b className="down">{fmtPct(m.reserveChangePct)}</b> ({fmtUsd(a.baseline.res)} → {fmtUsd(a.current.res)}) in {m.minutesApart} min.</p>
      <p className="small muted" style={{ margin: "0 0 8px" }}>{a.causeText}</p>
      {full && (
        <div className="tablewrap"><table>
          <thead><tr><th>Measurement</th><th className="num">6h baseline</th><th className="num">Baseline</th><th className="num">Now</th></tr></thead>
          <tbody>
            <tr><td>Snapshot time (UTC)</td><td className="num mono">{a.longBaseline ? fmtUtc(a.longBaseline.t) : "not yet"}</td><td className="num mono">{fmtUtc(a.baseline.t)}</td><td className="num mono">{fmtUtc(a.current.t)}</td></tr>
            <tr><td>Liquidity (reserve_in_usd)</td><td className="num">{fmtUsd(a.longBaseline?.res)}</td><td className="num">{fmtUsd(a.baseline.res)}</td><td className="num">{fmtUsd(a.current.res)}</td></tr>
            <tr><td>Volume, trailing 1h</td><td className="num">{fmtUsd(a.longBaseline?.v1)}</td><td className="num">{fmtUsd(a.baseline.v1)}</td><td className="num">{fmtUsd(a.current.v1)}</td></tr>
            <tr><td>Trades, trailing 1h</td><td className="num">{a.longBaseline?.tx1 ?? "n/a"}</td><td className="num">{a.baseline.tx1}</td><td className="num">{a.current.tx1}</td></tr>
            <tr><td>Base token price</td><td className="num">{fmtUsd(a.longBaseline?.px)}</td><td className="num">{fmtUsd(a.baseline.px)}</td><td className="num">{fmtUsd(a.current.px)}</td></tr>
            <tr><td>Quote balance in pool</td><td className="num">{a.longBaseline?.qb?.toLocaleString("en-US") ?? "n/a"}</td><td className="num">{a.baseline.qb?.toLocaleString("en-US") ?? "n/a"}</td><td className="num">{a.current.qb?.toLocaleString("en-US") ?? "n/a"}</td></tr>
          </tbody>
        </table>
        <p className="tiny muted">sqrt(base×quote) change: {fmtPct(m.kChangePct)} · quote balance change: {fmtPct(m.quoteBalanceChangePct)} · price change: {fmtPct(m.priceChangePct)} · 1h turnover: {m.turnover1h != null ? m.turnover1h.toFixed(2) + "x" : "n/a"} · score {a.score}</p>
        {a.onchain ? <p className="tiny">On-chain check (slot {a.onchain.slot ?? "?"}, {fmtUtc(a.onchain.checkedAt)}): program <b>{a.onchain.programName ?? a.onchain.ownerProgram ?? "n/a"}</b>; {a.onchain.onchainQuote != null ? <>quote held on-chain {a.onchain.onchainQuote.toLocaleString("en-US")} ({a.onchain.method}); </> : null}{a.onchain.note}</p> : <p className="tiny muted">No on-chain cross-check for this pool in this run.</p>}
        </div>
      )}
    </div>
  );
}
