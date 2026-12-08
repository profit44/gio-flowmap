import { NextResponse } from "next/server";
import { isSolanaAddress } from "@/lib/cg/client";
import { onchainQuoteCheck } from "@/lib/solana/rpc";

export async function GET(req: Request, ctx: { params: Promise<{ address: string }> }) {
  const { address } = await ctx.params;
  const u = new URL(req.url);
  const quote = u.searchParams.get("quote") ?? "";
  const cgq = u.searchParams.get("cgQuote");
  if (!isSolanaAddress(address) || !isSolanaAddress(quote)) return NextResponse.json({ error: "invalid address" }, { status: 400 });
  try {
    return NextResponse.json(await onchainQuoteCheck(address, quote, cgq != null && cgq !== "" && Number.isFinite(Number(cgq)) ? Number(cgq) : null), { headers: { "cache-control": "s-maxage=60" } });
  } catch {
    return NextResponse.json({ error: "Solana RPC unavailable, try again" }, { status: 502 });
  }
}
