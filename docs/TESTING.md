# Test results

## Unit tests (Vitest) — 8 Dec 2026, 13:4x WIB
`npm test` → **6 files, 38 tests, all passed** (no network; recorded CoinGecko responses from 8 Dec 2026 in `tests/fixtures`).

| File | What it proves |
|---|---|
| normalize.test.ts (5) | Real CoinGecko JSON:API responses parse into pool points; unknown fields stay null; non-Solana pools dropped; categories/narratives parsed |
| quality.test.ts (5) | Healthy pool scores organic; the real look-alike USDT/USDT pool and the real hollow QRL/SOL pool are flagged; implausible reserves are always suspect; shares add up |
| divergence.test.ts (7) | Alert math and timestamps; LP withdrawal vs one-sided drain (constant-product invariant check) vs price markdown; no alert without a 40–180 min baseline; no look-ahead; floors respected; volume must rise |
| engines.test.ts (12) | Migration share shifts sum to zero; Wilson interval (5/10 → 0.237–0.763); survival classification and horizon windows; regime rules; SOL trend; sector shares; canonical JSON hashing; memo format |
| pipeline.test.ts (3) | First snapshot has no fabricated baseline; second snapshot creates an evidence-backed alert and report claim; re-running a timestamp does not duplicate history |
| clients.test.ts (6) | 429 retry with Retry-After then cache; 404 fails fast; refuses without a key; key never appears in the source log; address validation; on-chain check reads pool-owned vaults and says "not verifiable" for PDA vaults |

`tsc --noEmit`: clean. `next build`: success (17 routes).

## Live end-to-end checks (production, 8 Dec 2026 06:51 UTC)
All pages returned 200 in 0.7–1.6 s: `/`, `/alerts`, `/quality`, `/migration`, `/sectors`, `/launchpads`, `/reports`, `/reports/fm-202612080621`, `/method`, `/embed/divergence`, `/pool/{address}`, `/api/latest`, `/api/health`.
- Invalid input: `/api/pool/bad` → 400, `/api/onchain/bad` → 400.
- `/api/reports/fm-202612080621/verify` → recomputed SHA-256 equals the memo read back from Solana devnet (tx 3oLENKJ3…GvnwZ): **verified**.
- `/api/onchain/Ennxh6…SqDL7` → slot 478896990, owner PumpSwap AMM, 0.000000001 SOL in the pool-owned quote vault.
- Security headers present: X-Frame-Options DENY, nosniff, Referrer-Policy.

## Collector runs (GitHub Actions)
| Run | Snapshot (UTC) | Pools read | API calls | Alerts | Devnet anchor |
|---|---|---|---|---|---|
| 47996157091 | 05:41:12 | 155 | 26 | 0 (no baseline yet) | failed: devnet faucet closed (wallet then funded) |
| 48001535948 | 06:21:35 | 167 | 26 | 1 (QRL/SOL, high) | ✓ 3oLENKJ3…GvnwZ |

## Known failing / not yet working
- Live CoinGecko calls from Vercel (`/api/pool/{address}`, live section of `/pool/{address}`) return 502: the Vercel env var `COINGECKO_API_KEY` holds a placeholder, not the real key. Pages built from the snapshot log are unaffected. Fix: owner sets the key in Vercel and approves a redeploy.
