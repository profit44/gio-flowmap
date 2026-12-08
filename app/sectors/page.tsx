import { getLatest } from "@/lib/data";
import { fmtUsd, fmtPct, fmtUtc } from "@/lib/format";

export const revalidate = 300;
export const metadata = { title: "Sector Rotation · GIO Flowmap" };

export default async function Sectors() {
  const v = await getLatest();
  if (!v) return <div className="notice">Snapshot log unreachable.</div>;
  return (
    <>
      <h1>Sector Rotation</h1>
      <p className="lead">Solana launchpad ecosystems compete for the same speculative flow. Flowmap tracks each ecosystem&apos;s share of combined launchpad market cap at every snapshot (CoinGecko <code>/coins/categories</code>) and pairs it with on-chain narrative momentum from GeckoTerminal categories (<code>/onchain/categories</code>).</p>
      <h2>Solana ecosystems</h2>
      <div className="card tablewrap"><table>
        <thead><tr><th>Category</th><th className="num">Market cap</th><th className="num">24h change</th><th className="num">24h volume</th><th className="num">Volume / mcap</th><th className="num">Share of launchpad mcap</th><th className="num">Share shift</th></tr></thead>
        <tbody>{v.sectors.map((c) => <tr key={c.id}><td>{c.name}<div className="tiny muted mono">{c.id}</div></td><td className="num">{fmtUsd(c.mcap)}</td><td className={"num " + ((c.mcap24 ?? 0) >= 0 ? "up" : "down")}>{fmtPct(c.mcap24)}</td><td className="num">{fmtUsd(c.vol24)}</td><td className="num">{c.volToMcap != null ? (c.volToMcap * 100).toFixed(1) + "%" : "n/a"}</td><td className="num">{c.shareOfLaunchpadMcap != null ? c.shareOfLaunchpadMcap.toFixed(1) + "%" : "—"}</td><td className="num">{c.shareShiftPp != null ? (c.shareShiftPp >= 0 ? "+" : "") + c.shareShiftPp.toFixed(2) + " pp" : "—"}{c.baselineT ? <div className="tiny muted">vs {fmtUtc(c.baselineT)}</div> : null}</td></tr>)}</tbody>
      </table><p className="tiny muted">Share shift appears once a category snapshot ≥40 min older exists. The 24h change column is CoinGecko&apos;s own field.</p></div>
      <h2>Narrative momentum (on-chain categories)</h2>
      <p className="small muted">GeckoTerminal categories span multiple chains (as returned by the API). Momentum = 0.6×(1h volume change) + 0.4×(6h volume change), each clamped to [−100, 300].</p>
      <div className="card tablewrap"><table>
        <thead><tr><th>Narrative</th><th>State</th><th className="num">Momentum</th><th className="num">Vol Δ1h</th><th className="num">Vol Δ6h</th><th className="num">Vol Δ24h</th><th className="num">24h volume</th><th className="num">Liquidity</th></tr></thead>
        <tbody>{v.narratives.map((n) => <tr key={n.id}><td>{n.name}</td><td>{n.label}</td><td className="num">{n.momentum ?? "n/a"}</td><td className="num">{fmtPct(n.vch1)}</td><td className="num">{fmtPct(n.vch6)}</td><td className="num">{fmtPct(n.vch24)}</td><td className="num">{fmtUsd(n.vol24)}</td><td className="num">{fmtUsd(n.res)}</td></tr>)}</tbody>
      </table></div>
    </>
  );
}
