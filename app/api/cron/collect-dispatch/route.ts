import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const REPO = "profit44/gio-flowmap";
const WORKFLOW = "collect.yml";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(request: Request) {
  if (!authorized(request)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const token = process.env.GH_DISPATCH_TOKEN;
  if (!token) return NextResponse.json({ ok: false, error: "GH_DISPATCH_TOKEN not configured" }, { status: 500 });
  const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "content-type": "application/json",
      "user-agent": "gio-flowmap-vercel-scheduler",
    },
    body: JSON.stringify({ ref: "main", inputs: { force: "false" } }),
  });
  // Never echo upstream bodies (they could not contain the token, but keep responses minimal).
  if (res.status === 204 || res.ok) {
    console.log(`[collect-dispatch] dispatched ${WORKFLOW} (status ${res.status})`);
    return NextResponse.json({ ok: true, dispatched: true, status: res.status, at: new Date().toISOString() });
  }
  console.error(`[collect-dispatch] GitHub dispatch failed: ${res.status}`);
  return NextResponse.json({ ok: false, dispatched: false, status: res.status }, { status: 502 });
}

export const GET = handle;
export const POST = handle;
