# Security review (8 Dec 2026)

| Area | Finding | Status |
|---|---|---|
| API key exposure | Key only in server env / Actions secret; no `NEXT_PUBLIC_` variables; source log stores paths only (unit-tested); `git grep` for the key over the repo and data branch finds nothing | OK |
| Secrets in git | `.env*` ignored; devnet keypair kept outside the repo and stored as an Actions secret | OK |
| Input validation | Pool and quote addresses must match base58 32–44 chars before any upstream call; report ids must match `fm-\d{10,12}` | OK |
| SSRF | Upstream hosts are fixed (CoinGecko, Solana RPC, raw.githubusercontent.com); user input is only a validated path segment | OK |
| Transactions | No mainnet signing anywhere; anchor script hard-fails on non-devnet RPC | OK |
| Headers | `X-Frame-Options: DENY` (except `/embed/*`), `nosniff`, referrer policy, permissions policy, `x-powered-by` removed | OK |
| Error leakage | API routes return generic errors plus upstream HTTP status only | OK |
| Abuse / cost | Live routes cached 2–5 min at the edge and in memory; collector is the only scheduled consumer | Acceptable |
| Data integrity | Append-only snapshot log in git history + devnet hash anchors | OK |
| Dependencies | Runtime deps: next, react, react-dom, server-only. `@solana/web3.js` is collector-only (devDependency) | `npm audit --omit=dev` (8 Dec 2026): 1 high + 1 moderate, both PostCSS advisories via the copy bundled inside next@15.5.29. PostCSS only runs at build time on our own CSS, so attacker-controlled CSS never reaches it. Fix requires next@16 (breaking); accepted for the hackathon, upgrade after. |
| Wallet safety | Flowmap never asks for a wallet, seed phrase or private key | OK |
