import { DIVERGENCE_RULES as D } from "@/lib/engine/divergence";
import { SURVIVAL_RULES as S } from "@/lib/engine/survival";
import { SOLANA_SECTOR_IDS } from "@/lib/engine/sectors";
import { METHOD_VERSION } from "@/lib/pipeline";
import { getLatest } from "@/lib/data";
import { Coverage } from "@/components/Bits";

export const revalidate = 300;
export const metadata = { title: "Method & data provenance · GIO Flowmap" };

const ENDPOINTS: [string, string, string][] = [
  ["/onchain/networks/solana/pools?sort=h24_volume_usd_desc&page=1..5", "Discovery: most active Solana pools", "hourly"],
  ["/onchain/pools/megafilter?networks=solana&reserve_in_usd_min=50000&sort=h24_volume_usd_desc", "Discovery: liquid pools only", "hourly, 3 pages"],
  ["/onchain/networks/solana/trending_pools?duration=1h", "Discovery: trending pools", "hourly"],
  ["/onchain/networks/solana/pools/multi/{≤30 addresses}?include=base_token,quote_token,dex&include_composition=true", "One consistent read of every tracked pool incl. token balances", "hourly, ≤12 calls"],
  ["/onchain/pools/megafilter?networks=solana&dexes={launchpad}&sort=pool_created_at_desc", "Launchpad cohort sampling (pump-fun, meteora-dbc, raydium-launchlab, letsbonk-fun, bags-fm)", "hourly, 5 calls"],
  ["/onchain/networks/solana/tokens/multi/{addresses}?include=top_pools", "Did a fading launch migrate to an AMM pool?", "only when needed"],
  ["/coins/categories", "Solana ecosystem sector values (market cap, 24h change, volume)", "hourly"],
  ["/onchain/categories?sort=h24_volume_usd_desc", "Narrative momentum (volume change 1h/6h/24h)", "hourly"],
  ["/global", "Market-wide context", "hourly"],
  ["/coins/solana/market_chart?vs_currency=usd&days=30&interval=daily", "SOL trend inputs for regime detection", "hourly (cached 1h)"],
  ["/onchain/networks/solana/pools/{address}?include_composition=true", "Pool page, live (server proxy, cached 2 min)", "on demand"],
  ["/onchain/networks/solana/pools/{address}/ohlcv/hour", "Pool page hourly volume, live (cached 5 min)", "on demand"],
];

export default async function Method() {
  const v = await getLatest();
  return (
    <>
      <h1>Method &amp; data provenance</h1>
      <p className="lead">Method version <code>{METHOD_VERSION}</code>. Everything on this site is computed from CoinGecko API responses and Solana RPC reads recorded by an hourly GitHub Actions collector into the public <a href="https://github.com/profit44/gio-flowmap/tree/data">data branch</a>. The browser never sees the API key; the app reads the snapshot log and calls CoinGecko only through server routes.</p>
      {v ? <Coverage c={v.coverage} /> : null}
      <h2>Why our own snapshots</h2>
      <p className="small">CoinGecko serves current pool liquidity (<code>reserve_in_usd</code>) and token balances, and historical OHLCV for price and volume, but no liquidity history. Liquidity divergence needs liquidity at two points in time, so Flowmap records it itself. History starts at the first collector run (8 Dec 2026) and is never backfilled or interpolated. If a pool has no snapshot 40–180 minutes old, it is simply not evaluated.</p>
      <h2>Liquidity Divergence rule</h2>
      <ul className="small">
        <li>Baseline: the stored snapshot closest to {D.baselineTargetMinutes} min before now, within {D.baselineMinMinutes}–{D.baselineMaxMinutes} min (strictly earlier points only, so no look-ahead). Historical comparison: closest to {D.longTargetMinutes / 60}h before, within {D.longMinMinutes / 60}–{D.longMaxMinutes / 60}h.</li>
        <li>Volume rising: trailing-1h volume or trade count ≥ {D.volumeRatio}x the baseline value, and current 1h volume ≥ ${D.minCurrentVolume1hUsd.toLocaleString("en-US")}.</li>
        <li>Liquidity weakening: reserve_in_usd fell ≥ {Math.abs(D.reserveDropPct)}% and the baseline reserve was ≥ ${D.minBaselineReserveUsd.toLocaleString("en-US")}.</li>
        <li>Cause attribution from token balances: sqrt(base×quote) down ≥ {Math.abs(D.lpWithdrawalKPct)}% → likely LP withdrawal (swaps keep it ~constant in constant-product pools; approximate for concentrated liquidity); quote balance down ≥ {Math.abs(D.drainQuotePct)}% with stable depth → one-sided exit drain; otherwise a price drop ≥ 10% → price markdown; else unexplained.</li>
        <li>Severity score = log2(volume ratio, capped) + liquidity drop/10 + cause bonus (LP withdrawal +2, drain +1.5). High ≥ 9, medium ≥ 5.</li>
      </ul>
      <h2>Volume Quality</h2>
      <p className="small">Start at 100 and subtract transparent penalties: turnover ≥50x liquidity (−30, −45 at ≥1000x); average trade ≥ $20K with &lt;100 wallets (−25); ≥40 trades per wallet with ≥500 trades (−20); ≥200 buyers with sellers &lt;2% of buyers (−30); identical base/quote symbol (−35) or thin stable/stable pair (−25); look-alike non-Latin ticker characters (−25); implausible reserve above $1B or above 2x FDV (−60, excluded from flow totals); liquidity under $1K with ≥ $100K volume (−20). Organic ≥70, mixed 40–69, suspect &lt;40.</p>
      <h2>Liquidity Migration</h2>
      <p className="small">Aggregate liquidity and 1h volume by venue family and by quote asset over the same pools at two times (about 24h apart once available, otherwise the earliest snapshot). Suspect pools are excluded so wash volume cannot fake a migration.</p>
      <h2>Launchpad Survival Index</h2>
      <p className="small">Sample the ~20 newest pools per launchpad each hour, then re-read each one once inside the 1h (50–180 min), 6h (5.5–9h) and 24h (23–30h) windows. Active: liquidity ≥ ${S.activeMinReserveUsd.toLocaleString("en-US")} and ≥ {S.activeMinTx1h} trades in the last hour. Migrated: the token has an AMM pool with ≥ $5K liquidity. Thin: liquidity ≥ ${S.thinMinReserveUsd} or any trade. Survival = (active + migrated) / checked, with 95% Wilson intervals.</p>
      <h2>Sector Rotation &amp; Market Regime</h2>
      <p className="small">Sectors: CoinGecko categories {SOLANA_SECTOR_IDS.join(", ")}. Rotation = change in each launchpad ecosystem&apos;s share of combined launchpad market cap between snapshots. Regime: trend votes (SOL 7d change, SOL vs 20-day average, Solana meme sector 24h change), flow votes (same-pool liquidity change vs previous snapshot) and churn votes (volume up while liquidity down, ≥3 divergences, &gt;30% suspect volume). All inputs are printed with each regime label.</p>
      <h2>Solana integration</h2>
      <ul className="small">
        <li>Mainnet reads (no signing): <code>getAccountInfo</code> identifies the pool&apos;s owning program (PumpSwap, Raydium, Meteora, Orca, Pump.fun curve…); <code>getTokenAccountsByOwner</code> reads the quote vault to cross-check CoinGecko&apos;s exit-liquidity figure for alerted and flagged pools.</li>
        <li>Devnet writes only: every report&apos;s SHA-256 is written with the SPL Memo program (<code>MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr</code>) as <code>gio-flowmap:v1:&lt;report-id&gt;:&lt;sha256&gt;</code>. The Verify button recomputes the hash and compares it with the memo read back from devnet.</li>
      </ul>
      <h2>CoinGecko endpoints used</h2>
      <div className="card tablewrap"><table><thead><tr><th>Endpoint (Pro API)</th><th>Purpose</th><th>Frequency</th></tr></thead><tbody>{ENDPOINTS.map((e) => <tr key={e[0]}><td className="mono">{e[0]}</td><td>{e[1]}</td><td>{e[2]}</td></tr>)}</tbody></table>
      <p className="tiny muted">About 25–40 API calls per hourly run (roughly 20–30K credits per month). Responses are cached in memory and in the Next.js data cache; 429 responses are retried with Retry-After / exponential backoff.</p></div>
      <h2>Known limits</h2>
      <ul className="small"><li>The tracked universe is the most active ~150–360 pools, not every Solana pool.</li><li>reserve_in_usd depends on CoinGecko&apos;s pricing; token balances are used to separate price effects from real outflows.</li><li>GitHub Actions schedules can be delayed; each snapshot carries its real collection timestamp.</li><li>Heuristic flags are not proof of manipulation.</li></ul>
    </>
  );
}
