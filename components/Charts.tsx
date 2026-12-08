type Pt = { x: number; y: number | null };

export function LineChart({ series, height = 140, yFormat = (v: number) => String(v), title }: { series: { name: string; color: string; points: Pt[] }[]; height?: number; yFormat?: (v: number) => string; title?: string }) {
  const W = 560, H = height, P = { l: 56, r: 10, t: 10, b: 22 };
  const all = series.flatMap((s) => s.points.filter((p) => p.y != null && Number.isFinite(p.y)) as { x: number; y: number }[]);
  if (all.length < 2) return <div className="muted small">Not enough stored snapshots yet to draw this chart ({all.length} point{all.length === 1 ? "" : "s"}). History is collected hourly and never backfilled.</div>;
  const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(0, ...ys), y1 = Math.max(...ys) || 1;
  const sx = (x: number) => P.l + ((x - x0) / Math.max(x1 - x0, 1)) * (W - P.l - P.r);
  const sy = (y: number) => H - P.b - ((y - y0) / Math.max(y1 - y0, 1e-9)) * (H - P.t - P.b);
  const fmtT = (x: number) => new Date(x).toISOString().slice(5, 16).replace("T", " ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={title ?? "chart"}>
      {[0, 0.5, 1].map((f) => { const y = y0 + (y1 - y0) * f; return <g key={f}><line x1={P.l} x2={W - P.r} y1={sy(y)} y2={sy(y)} stroke="#243040" /><text x={P.l - 6} y={sy(y) + 4} fill="#8b98a8" fontSize="10" textAnchor="end">{yFormat(y)}</text></g>; })}
      <text x={P.l} y={H - 6} fill="#8b98a8" fontSize="10">{fmtT(x0)} UTC</text>
      <text x={W - P.r} y={H - 6} fill="#8b98a8" fontSize="10" textAnchor="end">{fmtT(x1)} UTC</text>
      {series.map((s) => {
        const pts = s.points.filter((p) => p.y != null && Number.isFinite(p.y)) as { x: number; y: number }[];
        return <g key={s.name}><polyline fill="none" stroke={s.color} strokeWidth="2" points={pts.map((p) => `${sx(p.x)},${sy(p.y)}`).join(" ")} />{pts.map((p, i) => <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="2.5" fill={s.color} />)}</g>;
      })}
    </svg>
  );
}

export function Legend({ items }: { items: { name: string; color: string }[] }) {
  return <div className="row tiny muted">{items.map((i) => <span key={i.name}><span style={{ display: "inline-block", width: 10, height: 10, background: i.color, borderRadius: 2, marginRight: 4 }} />{i.name}</span>)}</div>;
}

export const PALETTE = ["#2dd4bf", "#fbbf24", "#60a5fa", "#a78bfa", "#f87171", "#4ade80", "#f472b6", "#94a3b8", "#fb923c", "#22d3ee"];

export function ShareBar({ parts }: { parts: { key: string; value: number; color?: string }[] }) {
  const tot = parts.reduce((s, p) => s + Math.max(p.value, 0), 0) || 1;
  return (
    <div>
      <div className="bar" style={{ height: 14 }}>{parts.map((p, i) => <span key={p.key} title={`${p.key}: ${((p.value / tot) * 100).toFixed(1)}%`} style={{ width: `${(Math.max(p.value, 0) / tot) * 100}%`, background: p.color ?? PALETTE[i % PALETTE.length] }} />)}</div>
      <Legend items={parts.map((p, i) => ({ name: `${p.key} ${((p.value / tot) * 100).toFixed(1)}%`, color: p.color ?? PALETTE[i % PALETTE.length] }))} />
    </div>
  );
}
