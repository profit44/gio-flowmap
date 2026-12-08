import { fmtUsd, fmtPct, fmtUtc } from "@/lib/format";

export const Sev = ({ s }: { s: string }) => <span className={`badge b-${s}`}>{s.toUpperCase()}</span>;
export const Tier = ({ t }: { t?: string }) => (t ? <span className={`badge b-${t}`}>{t}</span> : null);
export const Delta = ({ v }: { v: number | null | undefined }) => <span className={v == null ? "muted" : v >= 0 ? "up" : "down"}>{fmtPct(v ?? null)}</span>;
export const Usd = ({ v }: { v: number | null | undefined }) => <>{fmtUsd(v ?? null)}</>;
export const When = ({ iso }: { iso: string }) => <span className="mono" title={iso}>{fmtUtc(iso)}</span>;

export function Coverage({ c }: { c: { snapshots: number; firstT: string | null; lastT: string; hoursSpan: number; trackedPools: number; poolsWithBaseline: number } }) {
  return (
    <div className={c.snapshots < 6 ? "notice" : "ok"}>
      <b>History coverage:</b> {c.snapshots} stored snapshot{c.snapshots === 1 ? "" : "s"} over {c.hoursSpan}h ({c.firstT ? fmtUtc(c.firstT) : "n/a"} to {fmtUtc(c.lastT)}). {c.poolsWithBaseline} of {c.trackedPools} tracked pools have a 40–180 min baseline.
      {" "}Every point was recorded live by the hourly collector; nothing is backfilled or simulated.
    </div>
  );
}
