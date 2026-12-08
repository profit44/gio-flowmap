# Verified CoinGecko endpoints

Verified on 8 Dec 2026 around 12:30 WIB (05:30 UTC) with the project's CoinGecko **Pro** key (`/key` reports 500 requests/min and 500,000 monthly credits). HTTP status and response size are from that check.

| Endpoint | Status | Bytes | Used for |
|---|---|---|---|
| `/global` | 200 | 3,736 | Market context |
| `/coins/categories?order=market_cap_desc` | 200 | 357,766 | Solana ecosystem sectors |
| `/onchain/categories?sort=h24_volume_usd_desc` | 200 | 18,819 | Narrative momentum |
| `/onchain/networks/solana/dexes` | 200 | 2,888 | Venue ids for families |
| `/onchain/networks/solana/pools?sort=h24_volume_usd_desc&include=base_token,quote_token,dex` | 200 | 38,493 | Discovery |
| `/onchain/networks/solana/new_pools` | 200 | 38,403 | Checked; launch sampling uses megafilter instead |
| `/onchain/networks/solana/trending_pools?duration=1h` | 200 | 33,328 | Discovery |
| `/onchain/pools/megafilter?networks=solana&...` | 200 | 33,121 | Liquid-pool discovery and per-launchpad newest pools |
| `/coins/solana/market_chart?vs_currency=usd&days=30&interval=daily` | 200 | 3,218 | Regime trend inputs |
| `/coins/markets?category=solana-meme-coins` | 200 | 47,813 | Checked, not used |
| `/onchain/networks/solana/pools/multi/{addresses}?include_composition=true` | 200 | 5,130 | Hourly pool reads with token balances (composition confirmed present) |
| `/onchain/networks/solana/pools/{address}/ohlcv/hour` | 200 | 1,365 | Pool page live hourly volume |
| `/onchain/categories/pump-fun/pools` | 200 | 22,945 | Checked, not used |
| `/onchain/networks/solana/dexes/pumpswap/pools` | 200 | 31,438 | Checked, not used |
| `/onchain/networks/solana/pools/{address}?include_composition=true` | 200 | 2,119 | Pool page live read (base/quote balances, buy/sell volume) |
| `/onchain/networks/solana/pools/{address}/info` | 200 | 3,320 | Checked, not used |
| `/onchain/networks/solana/pools/{address}/trades` | 200 | 287,599 | Checked, not used (credit-heavy) |
| `/onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` | 200 | n/a | Launch migration detection |
| `/onchain/networks/solana/dexes/pumpswap/pools?sort=pool_created_at_desc` | **400** | n/a | Not supported, so not used |

Not available anywhere in the API: historical `reserve_in_usd`. That is why Flowmap records its own snapshots.

## Solana RPC methods

| Method | Cluster | Use |
|---|---|---|
| `getAccountInfo` (dataSlice 0) | mainnet, read-only | Pool exists? Owning program |
| `getTokenAccountsByOwner` (jsonParsed) | mainnet, read-only | Quote vault balance where the pool owns it |
| `getTransaction` | devnet | Read back the memo for report verification |
| `sendTransaction` (SPL Memo) | **devnet only** | Anchor report SHA-256 |
