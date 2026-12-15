import Link from "next/link";
import { getLatest } from "@/lib/data";
import { getRecentDivergences } from "@/lib/recent";
import { RecentAlerts } from "@/components/RecentAlerts";
import { AlertCard } from "@/components/AlertCard";
import { Coverage, Tier } from "@/components/Bits";
import { ShareBar } from "@/components/Charts";
import { fmtUsd, fmtPct, fmtUtc } from "@/lib/format";

export const revalidate = 300;

export default async function Home() {
  const [v, recent] = await Promise.all([getLatest(), getRecentDivergences(24)]);
  if (!v) return <div className="notice">The snapshot log is not reachable right now. The collector writes to the public data branch every hour; try again shortly.</div>;
  const s = v.quality.summary;
  const famShift = v.migration.family.filter((f) => f.resNow + f.resPrev > 50_000).slice(0, 4);
  const surv = v.survival.find((r) => r.dex === "ALL" && r.horizon === "h1");
  return (
    <>
      <div className="label">Solana liquidity migration intelligence · updated {fmtUtc(v.t)}</div>
      <h1>Where Solana liquidity is moving, and where volume is lying.</h1>
      <p className="lead">GIO Flowmap snapshots {v.coverage.trackedPools} of Solana&apos;s most active pools every hour through the CoinGecko API, then flags the moment trading volume rises while liquidity drains. Every alert shows the two timestamped measurements behind it, and every report hash is anchored on Solana devnet.</p>
      <Coverage c={v.coverage} />

      <div className="grid g4" style={{ marginTop: 14 }}>
        <div className="card hl"><div className="label">Market regime</div><div className="stat">{v.regime.label}</div><div className="small muted">confidence {v.regime.confidence}</div></div>
        <div className="card"><div className="label">Liquidity divergence alerts</div><div className="stat">{v.alerts.length}</div><div className="small muted">volume up, liquidity down (this hour)</div></div>
        <div className="card"><div className="label">Headline volume scored suspect</div><div className="stat down">{(s.suspectShare * 100).toFixed(1)}%</div><div className="small muted">of {fmtUsd(s.totalV24)} 24h volume in tracked pools</div></div>
        <div className="card"><div className="label">SOL (CoinGecko)</div><div className="stat">{fmtUsd(v.sol.last, 2)}</div><div className="small muted">7d {fmtPct(v.sol.sol7dPct)} · 30d {fmtPct(v.sol.sol30dPct)}</div></div>
      </div>

      <h2>Liquidity Divergence Alerts</h2>
      {v.alerts.length ? (
        <div className="grid g2">{v.alerts.slice(0, 4).map((a) => <AlertCard key={a.pool} a={a} />)}</div>
      ) : (
        <div className="card small">No pool currently meets the divergence rule (1h volume ≥1.5x its value ~1h earlier while liquidity fell ≥15%, liquidity ≥$20K at baseline). {v.coverage.poolsWithBaseline === 0 ? "The first comparison becomes possible once a second hourly snapshot exists." : "That is a real result for this hour, not missing data."}</div>
      )}
      <p className="small"><Link href="/alerts">All alerts with full evidence →</Link></p>
      {recent && recent.rows.length ? (
        <>
          <h3 style={{ marginTop: 14 }}>Recent alerts from earlier snapshots</h3>
          <RecentAlerts r={recent} limit={6} excludeReportId={v.reportId} />
        </>
      ) : null}

      <div className="grid g2">
        <div className="card">
          <h3>Volume quality of headline Solana DEX volume</h3>
          <ShareBar parts={[{ key: "organic", value: s.organicV24, color: "#4ade80" }, { key: "mixed", value: s.mixedV24, color: "#fbbf24" }, { key: "suspect", value: s.suspectV24, color: "#f87171" }]} />
          <table style={{ marginTop: 8 }}><tbody>{v.quality.flagged.slice(0, 5).map((q) => <tr key={q.pool}><td><Link href={`/pool/${q.pool}`}>{q.name}</Link> <Tier t={q.tier} /></td><td className="num">{fmtUsd(q.v24)}</td><td className="small muted">{q.flags.map((f) => f.code.replace(/_/g, " ")).join(", ")}</td></tr>)}</tbody></table>
          <Link className="small" href="/quality">Why these pools are flagged →</Link>
        </div>
        <div className="card">
          <h3>Liquidity by venue (tracked pools, suspect excluded)</h3>
          <ShareBar parts={v.migration.now.byFamily.slice(0, 7).map((b) => ({ key: b.key, value: b.res }))} />
          <p className="small muted" style={{ marginBottom: 4 }}>Share shift vs {v.migration.baselineLabel}{v.migration.comparedPools ? ` (${v.migration.comparedPools} same pools)` : ""}:</p>
          {famShift.length ? <table><tbody>{famShift.map((f) => <tr key={f.key}><td>{f.key}</td><td className="num">liquidity {f.resShiftPp >= 0 ? "+" : ""}{f.resShiftPp.toFixed(1)} pp</td><td className="num">1h volume {f.v1ShiftPp >= 0 ? "+" : ""}{f.v1ShiftPp.toFixed(1)} pp</td></tr>)}</tbody></table> : <p className="small muted">Needs a second snapshot.</p>}
          <Link className="small" href="/migration">Migration detail →</Link>
        </div>
      </div>

      <div className="grid g3" style={{ marginTop: 14 }}>
        <div className="card"><h3>Regime inputs</h3><ul className="small" style={{ paddingLeft: 18, margin: 0 }}>{v.regime.reasons.map((r) => <li key={r}>{r}</li>)}</ul></div>
        <div className="card"><h3>Launchpad ecosystems (24h)</h3><table><tbody>{v.sectors.slice(0, 6).map((c) => <tr key={c.id}><td>{c.name}</td><td className="num">{fmtUsd(c.mcap)}</td><td className="num"><span className={(c.mcap24 ?? 0) >= 0 ? "up" : "down"}>{fmtPct(c.mcap24)}</span></td></tr>)}</tbody></table><Link className="small" href="/sectors">Sector rotation →</Link></div>
        <div className="card"><h3>Launchpad Survival Index</h3>{surv && surv.n ? <><div className="stat">{((surv.survivalRate ?? 0) * 100).toFixed(0)}%</div><div className="small muted">of {surv.n} sampled launches alive ~1h after creation (95% CI {(surv.ci![0] * 100).toFixed(0)}–{(surv.ci![1] * 100).toFixed(0)}%)</div></> : <p className="small muted">Cohorts are being followed; first 1h checks appear after the next runs.</p>}<Link className="small" href="/launchpads">By launchpad →</Link></div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="row spread"><div><h3>Latest evidence report</h3><span className="small muted">{v.reportId} · {fmtUtc(v.t)} · hash anchored on Solana devnet</span></div><Link className="btn" href={`/reports/${v.reportId}`}>Read the report</Link></div>
      </div>
    </>
  );
}
