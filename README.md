# GIO Flowmap

**Where Solana liquidity is moving, and where volume is lying.**

GIO Flowmap is a Solana liquidity migration intelligence site for the CoinGecko × Superteam *Long Tail* hackathon, track **Analytics, Data & Media**. Every hour it snapshots Solana's most active pools through the CoinGecko API, records liquidity history that the API itself does not provide, and publishes evidence-backed findings. Each report's hash is anchored on Solana devnet.

- Live app: https://gio-flowmap.vercel.app
- Raw snapshot log (append-only, public): https://github.com/profit44/gio-flowmap/tree/data
- Built from scratch from 8 Dec 2026, inside the hackathon window. This is an independent codebase, not a fork of any earlier GIO project.

## What a reader gets

| Page | Question it answers |
|---|---|
| `/` Overview | What is the regime, which pools are diverging, how much headline volume is real? |
| `/alerts` **Liquidity Divergence Alerts** | Which pools have rising volume while liquidity drains, measured at two timestamps, and why (LP withdrawal, one-sided exit drain, or price markdown)? |
| `/quality` Volume Quality | Which top-volume pools are hollow, look-alike, implausible or one-sided, and what share of volume they make up |
| `/migration` Liquidity Migration | Which venues (PumpSwap, Raydium, Meteora, Orca, prop AMMs…) and quote assets are gaining or losing liquidity and flow, on the same pools |
| `/sectors` Sector Rotation | Pump.fun vs LetsBonk vs Believe vs Bags vs Moonshot share shifts, plus on-chain narrative momentum |
| `/launchpads` Launchpad Survival Index | What share of sampled launches are still alive or migrated after 1h / 6h / 24h, with 95% Wilson intervals |
| `/reports` Evidence Reports | Hourly claims with exact values, sources and a devnet-verifiable SHA-256 |
| `/pool/[address]` | Stored liquidity/volume history, live CoinGecko data and OHLCV, and a one-click on-chain exit-liquidity check |
| `/embed/divergence` | Embeddable widget for newsletters and community sites |
| `/method` | Every rule, threshold and endpoint |

## Screenshots

| Overview | Report verified on devnet | Volume Quality | Migration |
|---|---|---|---|
| ![](docs/screenshots/01-overview.png) | ![](docs/screenshots/08-report.png) | ![](docs/screenshots/03-quality.png) | ![](docs/screenshots/04-migration.png) |

More in [docs/screenshots](docs/screenshots). Demo video (2:23, captioned screen capture of the live app): see the Superteam submission.

## How to test in 60 seconds
1. Open https://gio-flowmap.vercel.app. The banner under the headline says how many snapshots exist and over how long.
2. Click **Divergence Alerts** to see the Liquidity Divergence Alerts with both timestamps and the cause read from token balances (or an honest "no pool meets the rule"). Below that, **Recent alerts from earlier snapshots** lists alerts from the last 24 hourly reports, so the feature can be checked even in an hour with no alert.
3. Click **Volume Quality** to see which high-volume pools are hollow, look-alike or implausible, and the measurement behind each flag.
4. Click **Reports**, open the newest report, and press **Verify against Solana devnet** to check its SHA-256 against the on-chain memo.
5. Open a pool (for example from an alert), and press **Verify exit liquidity on-chain** to read the pool's quote vault from Solana mainnet.
6. Check `/api/health` (CoinGecko reachability and snapshot age) and the public [data branch](https://github.com/profit44/gio-flowmap/tree/data) for the raw snapshot log.

## History coverage (read this first)
Flowmap's stored history starts with the first collector run on 8 Dec 2026. Nothing is backfilled.

Checked on 15 Dec 2026, about 14:40 WIB: there were **133 stored snapshots**, the newest from 2026-12-15 07:19:58 UTC (14:19 WIB). From 8 Dec to 10 Dec 11:20 WIB the snapshots were irregular, hours apart, because GitHub's scheduled runs were often dropped. Since **10 Dec 2026, 12:19 WIB**, there has been **one snapshot every hour with no missed hour** (checked through 15 Dec 14:19 WIB). The gaps of the early days are still in the log; they were not filled in.

Because snapshots are now about 60 minutes apart, the Liquidity Divergence Alert has a valid 40–180 min baseline for almost every tracked pool (354 of 360 in the latest snapshot) and **does fire on real data**. Across all 133 snapshots, 74 snapshots produced at least one alert, 114 alerts in total. In the hourly period since 10 Dec 12:19 WIB: 72 of 123 snapshots, 112 alerts. In the last 24 snapshots: 17 snapshots, 32 alerts. The newest snapshot can legitimately have zero alerts (the one at 12:19 WIB on 15 Dec had none; the one at 14:19 WIB had 1). The /alerts page and the overview therefore also list recent alerts read back from the published hourly reports, each linked to its report. Each report lists up to 5 alerts per snapshot.

## CoinGecko endpoints used
All through the CoinGecko Pro API (`pro-api.coingecko.com/api/v3`), server-side and cached:
- `/onchain/networks/solana/pools` (top pools), `/onchain/pools/megafilter` (liquid pools and newest launchpad pools), `/onchain/networks/solana/trending_pools`
- `/onchain/networks/solana/pools/multi/{addresses}?include_composition=true` (hourly read of tracked pools incl. token balances)
- `/onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` (launch migration check)
- `/onchain/networks/solana/pools/{address}` and `/onchain/networks/solana/pools/{address}/ohlcv/hour` (pool page, via server proxy)
- `/onchain/categories`, `/coins/categories`, `/global`, `/coins/solana/market_chart` (sectors, narratives, regime)
- `/ping` and `/key` (health and plan check)

Details and HTTP checks: [docs/ENDPOINTS.md](docs/ENDPOINTS.md) and [docs/COINGECKO.md](docs/COINGECKO.md).

## Solana integration
Read-only mainnet checks of pool ownership and quote-vault balances, and devnet Memo anchoring of report hashes that anyone can verify in the app. See [docs/SOLANA.md](docs/SOLANA.md).

## Architecture

```
GitHub Actions (.github/workflows/collect.yml), triggered hourly by a
Vercel schedule via /api/cron/collect-dispatch, with GitHub cron as backup
  scripts/collect.ts ── CoinGecko Pro API (≈26–40 calls) ──┐
                     └─ Solana mainnet RPC (read-only)  ────┤
  lib/engine/* (pure, unit-tested) → latest.json, report, state
  scripts/anchor.ts ── SPL Memo on Solana devnet (report SHA-256)
  commit → branch "data" (append-only snapshot log)

Next.js 15 on Vercel (app router, ISR 5 min)
  pages read data branch (raw.githubusercontent.com)
  /api/pool/* and /pool/* call CoinGecko via server proxy (key never in browser)
  /api/onchain/* reads Solana mainnet; /api/reports/*/verify reads devnet
```

Engines (`lib/engine`): `divergence.ts`, `quality.ts`, `migration.ts`, `sectors.ts`, `regime.ts`, `survival.ts`, `normalize.ts`. Orchestration: `lib/pipeline.ts`. Integrity: `lib/report.ts`, `lib/verify.ts`.

## Honesty rules built in
- History is only what the collector recorded. No backfill, no interpolation; every page shows how many snapshots exist.
- Divergence baselines are strictly earlier snapshots (no look-ahead; unit-tested).
- Flags state the measurement that triggered them. They are not accusations or financial advice.
- Implausible reserves (>$1B or >2x FDV) and suspect pools are excluded from flow totals so fake volume cannot fake a migration.

## Run it yourself

```bash
git clone https://github.com/profit44/gio-flowmap && cd gio-flowmap
npm ci
cp .env.example .env.local   # set COINGECKO_API_KEY (Pro or Demo; set COINGECKO_API_PLAN)
npm test                     # 38 unit tests, no network
npm run dev                  # reads the public data branch by default
# Optional: collect your own snapshot into ./store
COINGECKO_API_KEY=... npx tsx scripts/collect.ts --store ./store
```

To run your own collector, fork the repo, create an orphan `data` branch, and add the `COINGECKO_API_KEY` (and optionally `DEVNET_SECRET_KEY`) Actions secrets.

## Docs
- [Research: competitors and the unmet need](docs/RESEARCH.md)
- [Verified endpoints](docs/ENDPOINTS.md)
- [CoinGecko integration](docs/COINGECKO.md)
- [Solana integration](docs/SOLANA.md)
- [Security review](docs/SECURITY.md)
- [Test results](docs/TESTING.md)

## Data attribution
Market data: [CoinGecko API](https://www.coingecko.com/en/api) (onchain/GeckoTerminal endpoints, categories, global, coin charts). On-chain data: Solana RPC.

MIT License.
