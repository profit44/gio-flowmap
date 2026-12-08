import { NextResponse } from "next/server";
import { getLatest } from "@/lib/data";
import { cg } from "@/lib/cg/client";

export const dynamic = "force-dynamic";
export async function GET() {
  const v = await getLatest();
  const ageMin = v ? Math.round((Date.now() - Date.parse(v.t)) / 60000) : null;
  // A real upstream round trip (cached 10 min) so a misconfigured key shows up here instead of on a pool page.
  const coingeckoReachable = await cg("/ping", { ttlSeconds: 600, retries: 0 }).then(() => true).catch(() => false);
  return NextResponse.json({ ok: !!v, coingeckoKeyConfigured: Boolean(process.env.COINGECKO_API_KEY), coingeckoReachable, lastSnapshot: v?.t ?? null, snapshotAgeMinutes: ageMin, snapshots: v?.coverage.snapshots ?? 0 });
}
