# Competitor research and the unmet need

Researched 8 Dec 2026 (UTC+7). Statements about third-party products describe what their public pages showed when checked; they are not exhaustive feature audits.

## Who the user is

A Solana trader, researcher, journalist or community analyst who reads "top pools by volume" lists every day and wants to know two things before trusting them:

1. Is this volume real, and is there enough liquidity behind it to get out?
2. Where is liquidity actually moving: which venues, which launchpads, which narratives?

## What exists today

| Product | What it does well | Gap for this user |
|---|---|---|
| GeckoTerminal / DexScreener / Birdeye | Live pool pages with liquidity, volume, trades and charts | Rankings sort by volume; liquidity history is not shown next to volume history, and there is no alert when activity rises while liquidity drains. Look-alike and hollow pools appear in the same top lists as real markets. |
| DefiLlama DEX dashboards | Chain- and protocol-level volume and TVL over time | Aggregated: no pool-level quality filter, so wash volume is counted as volume; no launchpad survival view. |
| Bitquery investigations (e.g. "Solana Volume Bots", "Crypto wash trading on six chains") | Deep one-off studies; Bitquery reports 58.4% of the Solana DEX volume it indexed (24 Aug – 22 Sep 2026) failed its realness tests | Periodic articles, not a live, per-pool, reproducible feed; underlying pipeline is a paid API. |
| CoinPaprika education ("How to detect liquidity drains on DEX pools", Jul 2026) | Explains per-block reserve-change drain detection | An explainer, not a product; per-block monitoring needs indexer infrastructure. |
| Rug checkers (RugCheck and similar) | Token-level risk: authorities, holders, LP lock | Token snapshot, not flow: they do not say whether volume is rising into a shrinking pool right now. |
| Dune dashboards | Flexible SQL analytics | Need SQL skills; most dashboards are static views, without evidence-linked alerts or integrity proofs. |

## The unmet need

Nobody we found publishes a **readable, hourly, evidence-backed** answer to: *"Which Solana pools are seeing more trading while their liquidity shrinks, why is the liquidity shrinking, and how much of today's headline volume is real?"*, with every number traceable to a timestamped API read and every report tamper-evident.

## GIO Flowmap's answer

- **Liquidity Divergence Alert**: volume (or trades) up ≥1.5x while liquidity is down ≥15% over ~1h, measured on two stored snapshots. Token balances explain the cause: LP withdrawal (sqrt(x·y) falls), one-sided exit drain (quote side falls), or price markdown.
- **Volume Quality**: transparent penalties that separate organic from suspect headline volume (hollow pools, look-alike tickers, implausible reserves, missing sellers).
- **Liquidity Migration**: venue and quote-asset share shifts on the same pools over time, with suspect pools excluded.
- **Launchpad Survival Index**: follows sampled launches at 1h/6h/24h, including migration to AMMs, with Wilson confidence intervals.
- **Sector Rotation & Market Regime**: CoinGecko categories and SOL trend with every rule input printed.
- **Evidence Reports**: hourly claims with exact values; SHA-256 anchored on Solana devnet and verifiable in one click.

## Why this fits Analytics, Data & Media

The track asks for "something people read, watch and share" and judges "is the insight original and accurate, and would people share it?". Flowmap's main output is a report people read; the alert cards and `/embed/divergence` widget are shareable; accuracy is defended by stored evidence and on-chain integrity rather than claims.

## Honest limits

- History starts with the first collector run on 8 Dec 2026. Results before that do not exist and are not simulated.
- Hourly resolution misses drains that start and finish inside an hour (per-block monitors catch those).
- The tracked universe is the most active ~150–360 pools, not all of Solana.
