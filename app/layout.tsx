import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "GIO Flowmap · Solana liquidity migration intelligence",
  description: "Where Solana liquidity is moving, and where volume is lying. Liquidity Divergence Alerts with timestamped evidence, built on CoinGecko onchain data and Solana RPC.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top"><div className="wrap">
          <Link href="/" className="brand">GIO <span>Flowmap</span></Link>
          <nav>
            <Link href="/alerts">Divergence Alerts</Link>
            <Link href="/quality">Volume Quality</Link>
            <Link href="/migration">Migration</Link>
            <Link href="/sectors">Sectors</Link>
            <Link href="/launchpads">Launchpads</Link>
            <Link href="/reports">Reports</Link>
            <Link href="/method">Method</Link>
          </nav>
        </div></header>
        <main><div className="wrap">{children}</div></main>
        <footer><div className="wrap">
          Data: <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a> (onchain / GeckoTerminal endpoints, categories, global, coin charts) and Solana RPC (mainnet reads, devnet Memo anchoring). Research output, not financial advice. Flags describe measurements, not intent.
          {" "}· <a href="https://github.com/profit44/gio-flowmap" target="_blank" rel="noreferrer">Source</a> · <a href="https://github.com/profit44/gio-flowmap/tree/data" target="_blank" rel="noreferrer">Raw snapshot log</a>
        </div></footer>
      </body>
    </html>
  );
}
