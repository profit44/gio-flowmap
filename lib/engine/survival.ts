import type { CohortEntry, CohortStatus, PoolPoint } from "../types";

export const SURVIVAL_RULES = { activeMinReserveUsd: 5_000, activeMinTx1h: 5, thinMinReserveUsd: 500 } as const;

/** Classify a launch at a horizon using only data observed at that horizon. */
export function classify(p: PoolPoint | undefined, migratedTo: string | undefined): CohortStatus {
  if (migratedTo) return "migrated";
  if (!p) return "missing";
  const res = p.res ?? 0;
  if (res >= SURVIVAL_RULES.activeMinReserveUsd && p.tx1 >= SURVIVAL_RULES.activeMinTx1h) return "active";
  if (res >= SURVIVAL_RULES.thinMinReserveUsd || p.tx1 > 0) return "thin";
  return "dead";
}

/** Wilson score interval for a proportion (95%). Small samples get wide intervals, shown honestly. */
export function wilson(k: number, n: number): [number, number] | null {
  if (n === 0) return null;
  const z = 1.96, ph = k / n, d = 1 + (z * z) / n;
  const c = ph + (z * z) / (2 * n), m = z * Math.sqrt((ph * (1 - ph)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (c - m) / d), Math.min(1, (c + m) / d)];
}

export interface SurvivalRow { dex: string; horizon: "h1" | "h6" | "h24"; n: number; active: number; migrated: number; thin: number; dead: number; missing: number; survivalRate: number | null; ci: [number, number] | null }

/** Launchpad Survival Index: share of sampled launches still alive (active, or migrated to an AMM) at each horizon. */
export function survivalTable(cohorts: CohortEntry[]): SurvivalRow[] {
  const rows: SurvivalRow[] = [];
  const dexes = [...new Set(cohorts.map((c) => c.dex))].sort();
  for (const dex of [...dexes, "ALL"]) for (const h of ["h1", "h6", "h24"] as const) {
    const sample = cohorts.filter((c) => (dex === "ALL" || c.dex === dex) && c.checks[h]);
    const cnt = (s: CohortStatus) => sample.filter((c) => c.checks[h]!.status === s).length;
    const n = sample.length, active = cnt("active"), migrated = cnt("migrated");
    rows.push({ dex, horizon: h, n, active, migrated, thin: cnt("thin"), dead: cnt("dead"), missing: cnt("missing"), survivalRate: n ? (active + migrated) / n : null, ci: wilson(active + migrated, n) });
  }
  return rows;
}

export const HORIZON_MIN: Record<"h1" | "h6" | "h24", [number, number]> = { h1: [50, 180], h6: [330, 540], h24: [1380, 1800] };

/** Which horizon checks are due for this cohort entry at time now (each horizon checked once, inside its window). */
export function dueHorizons(c: CohortEntry, nowIso: string): ("h1" | "h6" | "h24")[] {
  const age = (Date.parse(nowIso) - Date.parse(c.created)) / 60000;
  return (["h1", "h6", "h24"] as const).filter((h) => !c.checks[h] && age >= HORIZON_MIN[h][0] && age <= HORIZON_MIN[h][1]);
}
