import "server-only";
import type { LatestView } from "./pipeline";
import type { Report } from "./report";

export const DATA_BASE = process.env.DATA_BASE_URL ?? "https://raw.githubusercontent.com/profit44/gio-flowmap/data";
export const REPO_URL = "https://github.com/profit44/gio-flowmap";
export const DATA_BRANCH_URL = "https://github.com/profit44/gio-flowmap/tree/data";

/** Always fetch fresh: raw.githubusercontent.com sends max-age=300 and Next's data cache kept stale snapshots for hours. */
export async function getData<T>(path: string, _revalidate = 0): Promise<T | null> {
  try {
    const r = await fetch(`${DATA_BASE}/${path}`, { cache: "no-store" });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

export const getLatest = () => getData<LatestView>("latest.json", 300);
export interface ReportIndexRow { id: string; t: string; title: string; hash: string; claims: number; anchor: null | { cluster: string; signature: string; memo: string; signer: string; slot: number | null; at: string } }
export const getReportIndex = () => getData<ReportIndexRow[]>("reports/index.json", 300);
export const getReport = (id: string) => (/^fm-\d{10,12}$/.test(id) ? getData<Report>(`reports/${id}.json`, 3600) : Promise.resolve(null));
export interface PoolHistoryFile { a: string; meta: { n: string; dex: string; base: string; quote: string; bs: string; qs: string; created: string | null }; lastSeen: string; h: [string, number | null, number, number, number, number | null, number | null, number | null, number][] }
export const getPoolHistory = (a: string) => getData<PoolHistoryFile>(`pools/${a}.json`, 300);
