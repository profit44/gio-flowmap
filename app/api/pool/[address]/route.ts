import { NextResponse } from "next/server";
import { cg, isSolanaAddress, CoinGeckoError } from "@/lib/cg/client";
import { normalizePools } from "@/lib/engine/normalize";

export async function GET(_req: Request, ctx: { params: Promise<{ address: string }> }) {
  const { address } = await ctx.params;
  if (!isSolanaAddress(address)) return NextResponse.json({ error: "invalid Solana address" }, { status: 400 });
  try {
    const [pool, ohlcv] = await Promise.all([
      cg(`/onchain/networks/solana/pools/${address}?include=base_token,quote_token,dex&include_composition=true`, { ttlSeconds: 120 }),
      cg(`/onchain/networks/solana/pools/${address}/ohlcv/hour?aggregate=1&limit=48`, { ttlSeconds: 300 }),
    ]);
    return NextResponse.json({ fetchedAt: new Date().toISOString(), source: "CoinGecko API /onchain/networks/solana/pools/{address} and /ohlcv/hour", pool: normalizePools(pool)[0] ?? null, ohlcv: (ohlcv as any)?.data?.attributes?.ohlcv_list ?? [] }, { headers: { "cache-control": "s-maxage=120" } });
  } catch (e) {
    console.error("pool route upstream error", e instanceof CoinGeckoError ? e.status : (e as Error)?.message);
    const status = e instanceof CoinGeckoError ? (e.status === 404 ? 404 : 502) : 502;
    return NextResponse.json({ error: status === 404 ? "pool not found on CoinGecko" : "upstream data temporarily unavailable", upstreamStatus: e instanceof CoinGeckoError ? e.status : null }, { status });
  }
}
