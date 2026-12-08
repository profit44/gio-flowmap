import { describe, it, expect } from "vitest";
import { computeView, emptyState } from "../lib/pipeline";
import type { Snapshot } from "../lib/types";
import { pool } from "./helpers";

const snap = (t: string, pools = [pool()]): Snapshot => ({ v: 1, t, sources: [{ endpoint: "/x", fetchedAt: t, status: 200, ms: 1 }], pools, categories: [], narratives: [], global: { mcap: null, mcapChange24: null, vol24: null, solDominance: null }, solDaily: [] });

describe("pipeline", () => {
  it("first snapshot: no alerts, coverage = 1, no fabricated baseline", () => {
    const { view, state } = computeView(emptyState(), snap("2026-12-08T09:00:00Z"));
    expect(view.alerts).toHaveLength(0); expect(view.coverage.snapshots).toBe(1); expect(view.coverage.poolsWithBaseline).toBe(0);
    expect(state.pools[pool().a].h).toHaveLength(1);
    expect(view.regime.confidence).toBe("low");
  });
  it("second snapshot 1h later produces an evidence-backed alert and a report claim", () => {
    const s1 = computeView(emptyState(), snap("2026-12-08T09:00:00Z")).state;
    const { view, report, state } = computeView(s1, snap("2026-12-08T10:00:00Z", [pool({ res: 60_000, v1: 40_000, tx1: 400, bb: 30_000, qb: 300 })]));
    expect(view.alerts).toHaveLength(1);
    expect(view.alerts[0].baseline.t).toBe("2026-12-08T09:00:00Z");
    expect(report.claims.some((c) => c.kind === "divergence")).toBe(true);
    expect(state.pools[pool().a].h).toHaveLength(2);
    expect(view.migration.comparedPools).toBe(1);
  });
  it("re-running the same timestamp does not duplicate history", () => {
    const s1 = computeView(emptyState(), snap("2026-12-08T09:00:00Z")).state;
    const s2 = computeView(s1, snap("2026-12-08T09:00:00Z")).state;
    expect(s2.pools[pool().a].h).toHaveLength(1); expect(s2.snapshots).toHaveLength(1);
  });
});
