import Link from "next/link";
import { getReportIndex } from "@/lib/data";
import { fmtUtc } from "@/lib/format";

export const revalidate = 300;
export const metadata = { title: "Evidence Reports · GIO Flowmap" };

export default async function Reports() {
  const idx = await getReportIndex();
  return (
    <>
      <h1>Evidence Reports</h1>
      <p className="lead">One report per hourly snapshot. Each claim carries the measurements, timestamps and endpoints behind it. The SHA-256 of every report (canonical JSON) is written to Solana devnet with the Memo program, so anyone can check that a report was not edited after publication.</p>
      <div className="card tablewrap"><table>
        <thead><tr><th>Report</th><th>Published (UTC)</th><th className="num">Claims</th><th>SHA-256</th><th>Devnet anchor</th></tr></thead>
        <tbody>{(idx ?? []).map((r) => <tr key={r.id}><td><Link href={`/reports/${r.id}`}>{r.title}</Link></td><td className="mono">{fmtUtc(r.t)}</td><td className="num">{r.claims}</td><td className="mono">{r.hash.slice(0, 16)}…</td><td>{r.anchor ? <a href={`https://explorer.solana.com/tx/${r.anchor.signature}?cluster=devnet`} target="_blank" rel="noreferrer">{r.anchor.signature.slice(0, 10)}…</a> : <span className="muted small">pending</span>}</td></tr>)}</tbody>
      </table>{!idx?.length && <p className="small muted">No reports yet.</p>}</div>
    </>
  );
}
