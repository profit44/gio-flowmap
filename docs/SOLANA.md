# Solana integration

Flowmap uses Solana in two ways that each do a job in the product. It never signs anything on mainnet.

## 1. Mainnet reads: is the exit liquidity really there?
For each alerted pool and the largest flagged pools, every hourly run (and the **Verify exit liquidity on-chain** button on any pool page) does:
1. `getAccountInfo(pool)` (zero-length data slice): does the pool account exist, and which program owns it? Known programs are named (PumpSwap, Pump.fun curve, Raydium AMM v4 / CLMM / CPMM / LaunchLab, Meteora DLMM / DAMM v1 / v2 / DBC, Orca Whirlpools).
2. `getTokenAccountsByOwner(pool, { mint: quoteMint })`: the quote-token vault balance where the pool account owns it (e.g. PumpSwap). For the Pump.fun curve, SOL held as lamports is read.
3. Compare with CoinGecko's `quote_token_balance`. Designs that keep vaults under a PDA authority are reported as "not verifiable by this method"; the result is never guessed.

Example (live, 8 Dec 2026 06:03 UTC, slot 478883495): QRL/SOL pool `F5Y3cT58Mn7DBcoyrejuBRKmyRMH5VRKMWCiMm18aiNJ` is owned by PumpSwap AMM and held 0.000363197 SOL of exit liquidity on-chain, while the pool showed about $32M of 24h volume on CoinGecko.

## 2. Devnet writes: tamper-evident reports
- Each hourly report is serialised as canonical JSON (sorted keys) and hashed with SHA-256.
- `scripts/anchor.ts` writes `gio-flowmap:v1:<report-id>:<sha256>` to **devnet** with the SPL Memo program (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`). The script refuses to run against any RPC URL that is not devnet.
- The signer is a throwaway devnet keypair stored only as the `DEVNET_SECRET_KEY` GitHub Actions secret (public key `BhaNoNBzdfNU4wBcAE3SvtR5gw5eDcTY1RmuNSMmZ8nh`). It was funded with 0.5 devnet SOL from another devnet test wallet because the devnet RPC faucet now returns 410.
- `/api/reports/[id]/verify` re-downloads the report, recomputes the hash, reads the transaction back from devnet (`getTransaction`) and compares the memo.
