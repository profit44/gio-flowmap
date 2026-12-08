import { notFound } from "next/navigation";
import { getPoolHistory } from "@/lib/data";
import { cg, isSolanaAddress } from "@/lib/cg/client";
import { normalizePools } from "@/lib/engine/normalize";
import { scoreVolumeQuality } from "@/lib/engine/quality";
import { familyOf } from "@/lib/engine/migration";
import { LineChart, Legend } from "@/components/Charts";
import { OnchainButton } from "@/components/OnchainButton";
import { Tier } from "@/components/Bits";
import { fmtUsd, fmtPct, fmtUtc } from "@/lib/format";

export const revalidate = 120;

export default async function PoolPage({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  if (!isSolanaAddress(address)) notFound();
  const [hist, live, ohlcv] = await Promise.all([
    getPoolHistory(address),
    cg(`/onchain/networks/solana/pools/${address}?include=base_token,quote_token,dex&include_composition=true`, { ttlSeconds: 120 }).then((d) => normalizePools(d)[0] ?? null).catch(() => null),
    cg<any>(`/onchain/networks/solana/pools/${address}/ohlcv/hour?aggregate=1&limit=48`, { ttlSeconds: 300 }).then((d) => (d?.data?.attributes?.ohlcv_list ?? []) as number[][]).catch(() => [] as number[][]),
  ]);
  if (!hist && !live) notFound();
  const fetchedAt = new Date().toISOString();
  const name = live?.n ?? hist?.meta.n ?? address;
  const q = live ? scoreVolumeQuality(live) : null;
  const h = hist?.h ?? [];
  const resSeries = [{ name: "Liquidity (reserve_in_usd)", color: "#2dd4bf", points: h.map((p) => ({ x: Date.parse(p[0]), y: p[1] })) }];
  const volSeries = [{ name: "Trailing 1h volume", color: "#fbbf24", points: h.map((p) => ({ x: Date.parse(p[0]), y: p[2] })) }];
  const ohlcvSeries = [{ name: "Hourly volume (CoinGecko OHLCV)", color: "#60a5fa", points: [...ohlcv].reverse().map((c) => ({ x: c[0] * 1000, y: c[5] })) }];
  return (
    <>
      <div className="label">Pool evidence · <span className="mono">{address}</span></div>
      <h1>{name}</h1>
      <p className="small muted">{familyOf(live?.dex ?? hist?.meta.dex ?? "")} · created {live?.created ? fmtUtc(live.created) : "n/a"} · <a href={`https://www.geckoterminal.com/solana/pools/${address}`} target="_blank" rel="noreferrer">GeckoTerminal</a> · <a href={`https://solscan.io/account/${address}`} target="_blank" rel="noreferrer">Solscan</a></p>
      <div className="grid g4">
        <div className="card"><div className="label">Liquidity (live)</div><div className="stat">{fmtUsd(live?.res)}</div></div>
        <div className="card"><div className="label">24h volume</div><div className="stat">{fmtUsd(live?.v24)}</div><div className="small muted">1h {fmtUsd(live?.v1)}</div></div>
        <div className="card"><div className="label">24h price</div><div className="stat">{fmtPct(live?.pc24)}</div><div className="small muted">{fmtUsd(live?.px)}</div></div>
        <div className="card"><div className="label">Volume quality</div><div className="stat">{q ? q.score : "n/a"}</div>{q ? <Tier t={q.tier} /> : null}</div>
      </div>
      {q && q.flags.length ? <div className="card" style={{ marginTop: 14 }}><h3>Why this pool is flagged</h3>{q.flags.map((f) => <div className="small" key={f.code}><b>{f.code.replace(/_/g, " ")}</b>: {f.text}</div>)}</div> : null}
      <h2>Stored history (Flowmap snapshots)</h2>
      <p className="small muted">{h.length} snapshot point(s){h.length ? ` from ${fmtUtc(h[0][0])} to ${fmtUtc(h[h.length - 1][0])}` : ""}. Recorded live by the hourly collector; never backfilled.</p>
      <div className="grid g2">
        <div className="card"><Legend items={resSeries} /><LineChart series={resSeries} yFormat={(y) => fmtUsd(y, 0)} /></div>
        <div className="card"><Legend items={volSeries} /><LineChart series={volSeries} yFormat={(y) => fmtUsd(y, 0)} /></div>
      </div>
      {h.length ? <details style={{ marginTop: 10 }}><summary>Raw stored points</summary><div className="tablewrap"><table><thead><tr><th>Snapshot (UTC)</th><th className="num">Liquidity</th><th className="num">1h vol</th><th className="num">24h vol</th><th className="num">1h trades</th><th className="num">Price</th><th className="num">Base bal.</th><th className="num">Quote bal.</th></tr></thead><tbody>{[...h].reverse().map((p) => <tr key={p[0]}><td className="mono">{fmtUtc(p[0])}</td><td className="num">{fmtUsd(p[1])}</td><td className="num">{fmtUsd(p[2])}</td><td className="num">{fmtUsd(p[3])}</td><td className="num">{p[4]}</td><td className="num">{fmtUsd(p[5])}</td><td className="num">{p[6]?.toLocaleString("en-US") ?? "n/a"}</td><td className="num">{p[7]?.toLocaleString("en-US") ?? "n/a"}</td></tr>)}</tbody></table></div></details> : null}
      <h2>Live hourly volume (CoinGecko OHLCV, last 48h)</h2>
      <div className="card"><Legend items={ohlcvSeries} /><LineChart series={ohlcvSeries} yFormat={(y) => fmtUsd(y, 0)} /><p className="tiny muted">Fetched {fmtUtc(fetchedAt)} via server proxy from /onchain/networks/solana/pools/{"{address}"}/ohlcv/hour (cached 5 min). OHLCV has no liquidity field, which is why Flowmap stores its own liquidity snapshots.</p></div>
      <h2>On-chain cross-check</h2>
      <div className="card">
        <p className="small muted">Reads the pool account and its quote vault directly from Solana mainnet (read-only) and compares with CoinGecko&apos;s composition. Quote balance on-chain per CoinGecko: {live?.qb?.toLocaleString("en-US") ?? "n/a"} {live?.qs}.</p>
        {live ? <OnchainButton pool={address} quote={live.quote} cgQuote={live.qb} /> : hist ? <><p className="tiny muted">Live CoinGecko read unavailable right now; comparing with the last stored snapshot ({fmtUtc(hist.lastSeen)}) instead.</p><OnchainButton pool={address} quote={hist.meta.quote} cgQuote={hist.h[hist.h.length - 1]?.[7] ?? null} /></> : <p className="small muted">Live pool data unavailable.</p>}
      </div>
    </>
  );
}
