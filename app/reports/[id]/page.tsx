import { notFound } from "next/navigation";
import Link from "next/link";
import { getReport, getReportIndex } from "@/lib/data";
import { VerifyButton } from "@/components/VerifyButton";
import { CopyText } from "@/components/CopyText";
import { fmtUtc } from "@/lib/format";

export const revalidate = 300;

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [rep, idx] = await Promise.all([getReport(id), getReportIndex()]);
  if (!rep) notFound();
  const row = idx?.find((r) => r.id === id);
  const md = [`# ${rep.title}`, ...rep.claims.map((c) => `- ${c.text}`), "", `Report ${rep.id}, sha256 ${row?.hash ?? "n/a"}${row?.anchor ? `, anchored on Solana devnet tx ${row.anchor.signature}` : ""}. Data: CoinGecko API + Solana RPC via GIO Flowmap.`].join("\n");
  return (
    <>
      <div className="label">Evidence report · {rep.id} · {rep.methodVersion}</div>
      <h1>{rep.title}</h1>
      <p className="small muted">Coverage: {rep.coverage.snapshots} snapshot(s), {rep.coverage.firstT ? fmtUtc(rep.coverage.firstT) : "n/a"} → {fmtUtc(rep.coverage.lastT)} ({rep.coverage.hoursSpan}h).</p>
      <div className="row" style={{ marginBottom: 12 }}><CopyText text={md} label="Copy as Markdown" /><Link className="btn ghost" href={`/api/reports/${rep.id}/verify`}>Verification JSON</Link></div>
      {rep.claims.map((c, i) => (
        <div className="card" key={c.id} style={{ marginBottom: 10 }}>
          <div className="label">Claim {i + 1} · {c.kind}</div>
          <p style={{ margin: "6px 0" }}>{c.text}</p>
          <details><summary>Evidence (exact values used)</summary><pre>{JSON.stringify(c.evidence, null, 2)}</pre></details>
        </div>
      ))}
      <div className="card">
        <h3>Integrity</h3>
        <div className="kv"><div>SHA-256 (canonical JSON)</div><div className="mono">{row?.hash ?? "n/a"}</div><div>Devnet memo tx</div><div className="mono">{row?.anchor ? <a href={`https://explorer.solana.com/tx/${row.anchor.signature}?cluster=devnet`} target="_blank" rel="noreferrer">{row.anchor.signature}</a> : "pending (anchored by the next collector run)"}</div></div>
        <div style={{ marginTop: 10 }}><VerifyButton id={rep.id} /></div>
      </div>
      <details style={{ marginTop: 12 }}><summary>Sources used in this run ({rep.sources.length} API reads)</summary><pre>{rep.sources.map((s) => `${s.fetchedAt}  ${s.status}  ${s.endpoint.replace(/multi\/[^?]+/, "multi/{30 pool addresses}").replace(/tokens\/multi\/[^?]+/, "tokens/multi/{addresses}")}`).join("\n")}</pre></details>
      <p className="tiny muted">{rep.disclaimer}</p>
    </>
  );
}
