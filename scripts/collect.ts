/**
 * GIO Flowmap collector: one run = one timestamped snapshot.
 * Usage: COINGECKO_API_KEY=... tsx scripts/collect.ts --store ./store
 * Writes append-only history into the store directory (the repo's "data" branch in production).
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { cg, sourceLog } from "../lib/cg/client";
import { normalizePools, normalizeCategories, normalizeNarratives, normalizeGlobal } from "../lib/engine/normalize";
import { SOLANA_SECTOR_IDS } from "../lib/engine/sectors";
import { classify, dueHorizons } from "../lib/engine/survival";
import { kindOf } from "../lib/engine/migration";
import { computeView, emptyState, type StoreState } from "../lib/pipeline";
import { onchainQuoteCheck, type OnchainCheck } from "../lib/solana/rpc";
import { reportHash } from "../lib/report";
import type { CohortEntry, PoolPoint, Snapshot } from "../lib/types";

const args = process.argv.slice(2);
const STORE = args.includes("--store") ? args[args.indexOf("--store") + 1] : "./store";
const NO_ONCHAIN = args.includes("--no-onchain");
const MAX_TRACKED = 360;
const LAUNCHPADS = ["pump-fun", "meteora-dbc", "raydium-launchlab", "letsbonk-fun", "bags-fm"];

const readJson = <T,>(p: string, fallback: T): T => { try { return JSON.parse(readFileSync(join(STORE, p), "utf8")) as T; } catch { return fallback; } };
const writeJson = (p: string, v: unknown, pretty = false) => { const f = join(STORE, p); mkdirSync(f.slice(0, f.lastIndexOf("/")), { recursive: true }); writeFileSync(f, pretty ? JSON.stringify(v, null, 2) : JSON.stringify(v)); };
const chunk = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const safe = async <T,>(label: string, f: () => Promise<T>, fb: T): Promise<T> => { try { return await f(); } catch (e) { console.error("WARN", label, (e as Error).message); return fb; } };

async function main() {
  const t = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const state: StoreState = { ...emptyState(), pools: readJson("state/pools.json", {}), series: readJson("state/series.json", []), cohorts: readJson("state/cohorts.json", []), categoryHistory: readJson("state/categories.json", []), snapshots: readJson("state/snapshots.json", []) };
  console.log(`[collect] ${t} store=${STORE} prior snapshots=${state.snapshots.length} pools in state=${Object.keys(state.pools).length}`);

  // 1. Discovery (which pools to watch this hour)
  const discovered: string[] = [];
  const addAll = (doc: any) => { for (const p of normalizePools(doc)) if (!discovered.includes(p.a)) discovered.push(p.a); };
  for (let page = 1; page <= 5; page++) addAll(await safe("top pools", () => cg(`/onchain/networks/solana/pools?page=${page}&sort=h24_volume_usd_desc`, { ttlSeconds: 300 }), {}));
  for (let page = 1; page <= 3; page++) addAll(await safe("megafilter liquid", () => cg(`/onchain/pools/megafilter?networks=solana&sort=h24_volume_usd_desc&reserve_in_usd_min=50000&page=${page}`, { ttlSeconds: 300 }), {}));
  addAll(await safe("trending", () => cg(`/onchain/networks/solana/trending_pools?duration=1h&page=1`, { ttlSeconds: 300 }), {}));
  const prevTracked = Object.entries(state.pools).filter(([, s]) => Date.parse(t) - Date.parse(s.lastSeen) < 24 * 3600e3).sort((a, b) => (b[1].h.at(-1)?.[3] ?? 0) - (a[1].h.at(-1)?.[3] ?? 0)).map(([a]) => a);
  const tracked = [...new Set([...discovered, ...prevTracked])].slice(0, MAX_TRACKED);

  // 2. One consistent read of every tracked pool, with token-balance composition
  const pools: PoolPoint[] = [];
  for (const c of chunk(tracked, 30)) {
    const doc = await safe("multi", () => cg(`/onchain/networks/solana/pools/multi/${c.join(",")}?include=base_token,quote_token,dex&include_composition=true`, { ttlSeconds: 120 }), {});
    pools.push(...normalizePools(doc));
  }
  console.log(`[collect] discovered=${discovered.length} tracked=${tracked.length} read=${pools.length}`);

  // 3. Market context
  const categories = normalizeCategories(await safe("categories", () => cg<any[]>("/coins/categories?order=market_cap_desc", { ttlSeconds: 600 }), []), [...SOLANA_SECTOR_IDS]);
  const narratives = normalizeNarratives(await safe("onchain categories", () => cg("/onchain/categories?sort=h24_volume_usd_desc&page=1", { ttlSeconds: 600 }), {}));
  const global = normalizeGlobal(await safe("global", () => cg("/global", { ttlSeconds: 600 }), {}));
  const chart = await safe("sol chart", () => cg<any>("/coins/solana/market_chart?vs_currency=usd&days=30&interval=daily", { ttlSeconds: 3600 }), { prices: [] });
  const solDaily = (chart.prices ?? []) as [number, number][];

  // 4. Launchpad cohorts: sample the newest launches per launchpad, re-check at +1h / +6h / +24h
  const cohorts: CohortEntry[] = [...state.cohorts];
  const known = new Set(cohorts.map((c) => c.a));
  for (const dex of LAUNCHPADS) {
    const doc = await safe("launches " + dex, () => cg(`/onchain/pools/megafilter?networks=solana&dexes=${dex}&sort=pool_created_at_desc&page=1`, { ttlSeconds: 120 }), {});
    for (const p of normalizePools(doc)) {
      if (known.has(p.a) || !p.created || Date.parse(t) - Date.parse(p.created) > 90 * 60e3) continue;
      cohorts.push({ a: p.a, base: p.base, dex: p.dex === "unknown" ? dex : p.dex, n: p.n, created: p.created, firstSeen: t, res0: p.res, checks: {} });
      known.add(p.a);
    }
  }
  const due = cohorts.map((c) => ({ c, hs: dueHorizons(c, t) })).filter((x) => x.hs.length);
  const dueAddrs = due.map((x) => x.c.a);
  const dueRead = new Map<string, PoolPoint>();
  for (const c of chunk(dueAddrs, 30)) for (const p of normalizePools(await safe("cohort multi", () => cg(`/onchain/networks/solana/pools/multi/${c.join(",")}`, { ttlSeconds: 120 }), {}))) dueRead.set(p.a, p);
  // tokens whose launch pool looks dead/missing: did liquidity migrate to an AMM pool?
  const suspectDead = due.filter((x) => { const s = classify(dueRead.get(x.c.a), undefined); return s === "dead" || s === "missing" || s === "thin"; }).map((x) => x.c.base).filter(Boolean);
  const migratedTo = new Map<string, string>();
  for (const c of chunk([...new Set(suspectDead)].slice(0, 90), 30)) {
    const doc: any = await safe("token multi", () => cg(`/onchain/networks/solana/tokens/multi/${c.join(",")}?include=top_pools`, { ttlSeconds: 300 }), {});
    const poolsById = new Map<string, any>((doc.included ?? []).filter((x: any) => x.type === "pool").map((x: any) => [x.id, x]));
    for (const tok of doc.data ?? []) {
      for (const ref of tok.relationships?.top_pools?.data ?? []) {
        const pool = poolsById.get(ref.id); const dex = pool?.relationships?.dex?.data?.id;
        if (pool && dex && kindOf(dex) === "amm" && Number(pool.attributes?.reserve_in_usd ?? 0) >= 5000) { migratedTo.set(tok.attributes.address, dex); break; }
      }
    }
  }
  for (const { c, hs } of due) for (const h of hs) {
    const p = dueRead.get(c.a); const mig = migratedTo.get(c.base);
    const status = classify(p, mig);
    c.checks[h] = { t, status, res: p?.res ?? null, tx1: p?.tx1 ?? 0, ...(mig ? { migratedTo: mig } : {}) };
  }
  const keepCohorts = cohorts.filter((c) => Date.parse(t) - Date.parse(c.created) < 30 * 3600e3 || Object.keys(c.checks).length).slice(-4000);
  console.log(`[collect] cohorts total=${keepCohorts.length} checked now=${due.length} migrations found=${migratedTo.size}`);

  const snap: Snapshot = { v: 1, t, sources: [...sourceLog], pools, categories, narratives, global, solDaily };
  const prevState: StoreState = { ...state, cohorts: keepCohorts };
  let { view } = computeView(prevState, snap);

  // 5. Solana mainnet read-only cross-checks of exit liquidity for the pools that matter most this hour
  const onchain: Record<string, OnchainCheck | null> = {};
  if (!NO_ONCHAIN) {
    const targets = [...view.alerts.slice(0, 8).map((a) => a.pool), ...view.quality.flagged.slice(0, 4).map((q) => q.pool)];
    for (const a of [...new Set(targets)]) {
      const p = pools.find((x) => x.a === a)!;
      onchain[a] = await safe("onchain " + a, () => onchainQuoteCheck(a, p.quote, p.qb), null);
    }
  }
  const out = computeView(prevState, snap, onchain);
  view = out.view;
  const report = out.report;
  const hash = reportHash(report);

  // 6. Persist (append-only snapshots + rolling state)
  writeJson(`snapshots/${t.slice(0, 10)}/${t.slice(11, 16).replace(":", "")}.json`, snap);
  writeJson("state/pools.json", out.state.pools);
  writeJson("state/series.json", out.state.series);
  writeJson("state/cohorts.json", out.state.cohorts);
  writeJson("state/categories.json", out.state.categoryHistory);
  writeJson("state/snapshots.json", out.state.snapshots);
  for (const [a, s] of Object.entries(out.state.pools)) if (pools.some((p) => p.a === a)) writeJson(`pools/${a}.json`, { a, ...s });
  writeJson("latest.json", view);
  writeJson(`reports/${report.id}.json`, report, true);
  const index = readJson<any[]>("reports/index.json", []).filter((r) => r.id !== report.id);
  index.unshift({ id: report.id, t: report.t, title: report.title, hash, claims: report.claims.length, anchor: null });
  writeJson("reports/index.json", index.slice(0, 500), true);
  console.log(`[collect] done: alerts=${view.alerts.length} flagged=${view.quality.flagged.length} regime="${view.regime.label}" credits=${view.creditsUsed} report=${report.id} sha256=${hash}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
