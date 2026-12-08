import { getLatest } from "@/lib/data";
import { SURVIVAL_RULES as S } from "@/lib/engine/survival";
import { familyOf } from "@/lib/engine/migration";

export const revalidate = 300;
export const metadata = { title: "Launchpad Survival Index · GIO Flowmap" };

export default async function Launchpads() {
  const v = await getLatest();
  if (!v) return <div className="notice">Snapshot log unreachable.</div>;
  const rows = v.survival.filter((r) => r.n > 0);
  return (
    <>
      <h1>Launchpad Survival Index</h1>
      <p className="lead">Every hour Flowmap samples the newest pools on each Solana launchpad (CoinGecko <code>/onchain/pools/megafilter</code>, newest first) and re-reads the same pools about 1h, 6h and 24h after creation. A launch &quot;survives&quot; if it is still active (liquidity ≥ ${S.activeMinReserveUsd.toLocaleString("en-US")} and ≥ {S.activeMinTx1h} trades in the last hour) or its token now trades in an AMM pool with ≥ $5,000 liquidity (migrated). Intervals are 95% Wilson intervals, so small samples look as uncertain as they are.</p>
      <p className="small muted">{v.coverage.cohorts} launches followed so far. Sampling note: each hourly sample covers the newest ~20 pools per launchpad at collection time, not every launch.</p>
      {rows.length ? (
        <div className="card tablewrap"><table>
          <thead><tr><th>Launchpad</th><th>Horizon</th><th className="num">Checked</th><th className="num">Active</th><th className="num">Migrated</th><th className="num">Thin</th><th className="num">Dead</th><th className="num">Missing</th><th className="num">Survival</th><th className="num">95% CI</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.dex + r.horizon}><td>{r.dex === "ALL" ? <b>All launchpads</b> : familyOf(r.dex)}</td><td>{r.horizon.replace("h", "")}h</td><td className="num">{r.n}</td><td className="num">{r.active}</td><td className="num">{r.migrated}</td><td className="num">{r.thin}</td><td className="num">{r.dead}</td><td className="num">{r.missing}</td><td className="num">{r.survivalRate != null ? (r.survivalRate * 100).toFixed(0) + "%" : "n/a"}</td><td className="num">{r.ci ? `${(r.ci[0] * 100).toFixed(0)}–${(r.ci[1] * 100).toFixed(0)}%` : "n/a"}</td></tr>)}</tbody>
        </table></div>
      ) : <div className="card small muted">No horizon checks completed yet. The first 1h checks happen in the run after a cohort is sampled.</div>}
    </>
  );
}
