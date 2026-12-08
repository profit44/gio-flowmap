import { NextResponse } from "next/server";
import { getLatest } from "@/lib/data";

export const revalidate = 300;
export async function GET() {
  const v = await getLatest();
  if (!v) return NextResponse.json({ error: "snapshot log unreachable" }, { status: 503 });
  return NextResponse.json(v, { headers: { "cache-control": "s-maxage=300, stale-while-revalidate=600", "x-data-source": "CoinGecko API via GIO Flowmap collector" } });
}
