# CoinGecko integration

CoinGecko is Flowmap's only market-data source. The collector and the server use one small client (`lib/cg/client.ts`).

## Plan and key handling
- Tested 8 Dec 2026: the key is a **Pro** key (`/key` → 500 req/min, 500,000 monthly credits). `COINGECKO_API_PLAN=demo` switches base URL and header for Demo keys.
- The key is read only from `process.env.COINGECKO_API_KEY` on the server (Vercel env var) and in GitHub Actions (repository secret). It is never sent to the browser, never logged, and never written to the data branch (the source log stores endpoint paths only; a unit test asserts this).
- The browser only talks to Flowmap routes (`/api/latest`, `/api/pool/[address]`, `/api/onchain/[address]`, `/api/reports/[id]/verify`). User input reaching an upstream URL is validated as a base58 Solana address first.

## Credit budget
| Path | Calls | When |
|---|---|---|
| Collector discovery (top pools ×5, megafilter ×3, trending ×1) | 9 | hourly |
| Tracked-pool reads with composition (`pools/multi`, 30 per call) | 6–12 | hourly |
| Launchpad sampling (megafilter per launchpad) | 5 | hourly |
| Cohort re-checks + token `top_pools` | 0–6 | hourly, only when due |
| Categories, onchain categories, global, SOL chart | 4 | hourly |
| Pool page live reads (pool + OHLCV) | 2 | on demand, cached 2–5 min |

Observed: 26 calls for the first run (8 Dec 2026, 05:41 UTC). About 20–30K credits per month at hourly cadence.

## Caching and rate limits
- In-memory TTL cache per path plus the Next.js data cache (`revalidate`) on Vercel.
- 429 and 5xx are retried up to 3 times; `Retry-After` is honoured (capped at 30 s), otherwise exponential backoff.
- 4xx (other than 429) fail fast with a typed `CoinGeckoError`; pages degrade to stored history instead of crashing.

## Attribution
Every page footer credits CoinGecko; every report lists each API read with its timestamp and HTTP status. See [ENDPOINTS.md](ENDPOINTS.md) for the verified endpoint list.
