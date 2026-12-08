import { NextResponse } from "next/server";
import { getLatest } from "@/lib/data";

export const dynamic = "force-dynamic";
export async function GET() {
  const v = await getLatest();
  const ageMin = v ? Math.round((Date.now() - Date.parse(v.t)) / 60000) : null;
  return NextResponse.json({ ok: !!v, coingeckoKeyConfigured: Boolean(process.env.COINGECKO_API_KEY), lastSnapshot: v?.t ?? null, snapshotAgeMinutes: ageMin, snapshots: v?.coverage.snapshots ?? 0 });
}
