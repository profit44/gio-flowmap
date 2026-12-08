import Link from "next/link";
import { getLatest } from "@/lib/data";
import { Tier } from "@/components/Bits";
import { ShareBar } from "@/components/Charts";
import { fmtUsd, fmtUtc } from "@/lib/format";
import { familyOf } from "@/lib/engine/migration";

export const revalidate = 300;
export const metadata = { title: "Volume Quality · GIO Flowmap" };

export default async function Quality() {
  const v = await getLatest();
  if (!v) return <div className="notice">Snapshot log unreachable.</div>;
  const s = v.quality.summary;
  return (
    <>
      <h1>Volume Quality</h1>
      <p className="lead">Ranking Solana pools by 24h volume rewards whoever can print the most volume. Flowmap scores every tracked pool with transparent penalties (turnover against real depth, average trade size against unique wallets, trades per wallet, missing sellers, look-alike pairs, implausible reserves). A flag is a measurement, not an accusation.</p>
      <div className="grid g3">
        <div className="card"><div className="label">Suspect</div><div className="stat down">{(s.suspectShare * 100).toFixed(1)}%</div><div className="small muted">{fmtUsd(s.suspectV24)} of 24h volume</div></div>
        <div className="card"><div className="label">Organic</div><div className="stat up">{(s.organicShare * 100).toFixed(1)}%</div><div className="small muted">{fmtUsd(s.organicV24)}</div></div>
        <div className="card"><div className="label">Pools scored</div><div className="stat">{s.pools}</div><div className="small muted">snapshot {fmtUtc(v.t)}</div></div>
      </div>
      <div className="card" style={{ marginTop: 14 }}><ShareBar parts={[{ key: "organic", value: s.organicV24, color: "#4ade80" }, { key: "mixed", value: s.mixedV24, color: "#fbbf24" }, { key: "suspect", value: s.suspectV24, color: "#f87171" }]} /></div>
      <h2>Flagged pools (largest 24h volume first)</h2>
      <div className="card tablewrap"><table>
        <thead><tr><th>Pool</th><th>Venue</th><th className="num">24h volume</th><th className="num">Liquidity</th><th className="num">Avg trade</th><th className="num">Score</th><th>Why</th></tr></thead>
        <tbody>{v.quality.flagged.map((q) => (
          <tr key={q.pool}><td><Link href={`/pool/${q.pool}`}>{q.name}</Link><div><Tier t={q.tier} /></div></td><td>{familyOf(q.dex)}</td><td className="num">{fmtUsd(q.v24)}</td><td className="num">{fmtUsd(q.res)}</td><td className="num">{fmtUsd(q.avgTradeUsd)}</td><td className="num">{q.score}</td>
          <td className="small">{q.flags.map((f) => <div key={f.code}><b>{f.code.replace(/_/g, " ")}</b> (−{f.penalty}): {f.text}</div>)}{q.onchain ? <div className="tiny muted">On-chain: {q.onchain.programName ?? q.onchain.ownerProgram ?? "n/a"}; {q.onchain.onchainQuote != null ? `quote held ${q.onchain.onchainQuote.toLocaleString("en-US")}; ` : ""}{q.onchain.note}</div> : null}</td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
