import { describe, it, expect } from "vitest";
import { shareShifts, aggregate } from "../lib/engine/migration";
import { wilson, classify, dueHorizons, survivalTable } from "../lib/engine/survival";
import { detectRegime, solTrend } from "../lib/engine/regime";
import { sectorRotation, narrativeMomentum } from "../lib/engine/sectors";
import { canonicalJson, reportHash, memoText } from "../lib/report";
import { pool } from "./helpers";

describe("migration", () => {
  it("share shifts sum to ~0 pp", () => {
    const s = shareShifts([{ key: "A", res: 60, v24: 0, v1: 10, pools: 1 }, { key: "B", res: 40, v24: 0, v1: 30, pools: 1 }], [{ key: "A", res: 50, v24: 0, v1: 20, pools: 1 }, { key: "B", res: 50, v24: 0, v1: 20, pools: 1 }]);
    expect(s.reduce((x, r) => x + r.resShiftPp, 0)).toBeCloseTo(0, 9);
    expect(s.find((r) => r.key === "A")!.resShiftPp).toBeCloseTo(10, 9);
  });
  it("aggregates by venue family", () => {
    const a = aggregate("t", [pool({ dex: "raydium" }), pool({ dex: "raydium-clmm" }), pool({ dex: "orca" })]);
    expect(a.byFamily.find((b) => b.key === "Raydium")!.pools).toBe(2);
  });
});

describe("launchpad survival", () => {
  it("wilson interval matches the textbook value for 5/10", () => {
    const [lo, hi] = wilson(5, 10)!; expect(lo).toBeCloseTo(0.2366, 3); expect(hi).toBeCloseTo(0.7634, 3);
    expect(wilson(0, 0)).toBeNull();
  });
  it("classifies launches", () => {
    expect(classify(pool({ res: 10_000, tx1: 10 }), undefined)).toBe("active");
    expect(classify(pool({ res: 100, tx1: 0 }), undefined)).toBe("dead");
    expect(classify(undefined, undefined)).toBe("missing");
    expect(classify(undefined, "pumpswap")).toBe("migrated");
  });
  it("checks each horizon once, inside its window", () => {
    const c = { a: "x", base: "b", dex: "pump-fun", n: "n", created: "2026-12-08T08:00:00Z", firstSeen: "", res0: 0, checks: {} };
    expect(dueHorizons(c, "2026-12-08T09:00:00Z")).toEqual(["h1"]);
    expect(dueHorizons({ ...c, checks: { h1: { t: "", status: "dead", res: 0, tx1: 0 } } }, "2026-12-08T09:00:00Z")).toEqual([]);
    expect(dueHorizons(c, "2026-12-08T08:20:00Z")).toEqual([]);
    const rows = survivalTable([{ ...c, checks: { h1: { t: "", status: "active", res: 1, tx1: 1 } } }, { ...c, a: "y", checks: { h1: { t: "", status: "dead", res: 0, tx1: 0 } } }]);
    expect(rows.find((r) => r.dex === "ALL" && r.horizon === "h1")!.survivalRate).toBe(0.5);
  });
});

describe("regime", () => {
  it("caps confidence at low with one snapshot", () => {
    const r = detectRegime({ sol7dPct: -10, sol30dPct: -20, solAbove20dAvg: false, globalMcap24Pct: -1, memeMcap24Pct: -5, universeRes: null, universeResPrev: null, universeV1: null, universeV1Prev: null, divergenceCount: 0, suspectVolumeShare: 0.1 });
    expect(r.confidence).toBe("low"); expect(r.label).toBe("Risk-off contraction");
  });
  it("detects speculative churn when volume rises on falling liquidity", () => {
    const r = detectRegime({ sol7dPct: 1, sol30dPct: 0, solAbove20dAvg: true, globalMcap24Pct: 0, memeMcap24Pct: 0, universeRes: 90, universeResPrev: 100, universeV1: 150, universeV1Prev: 100, divergenceCount: 5, suspectVolumeShare: 0.5 });
    expect(r.label).toBe("Speculative churn");
  });
  it("computes SOL trend from daily points", () => {
    const d: [number, number][] = Array.from({ length: 31 }, (_, i) => [i * 86400000, 100 + i]);
    const s = solTrend(d); expect(s.sol7dPct).toBeCloseTo(((130 - 123) / 123) * 100, 6); expect(s.solAbove20dAvg).toBe(true);
  });
});

describe("sectors", () => {
  it("computes launchpad shares and shifts", () => {
    const now = [{ id: "pump-fun", name: "Pump", mcap: 80, mcap24: 1, vol24: 8, updated: null }, { id: "letsbonk-fun-ecosystem", name: "Bonk", mcap: 20, mcap24: 1, vol24: 2, updated: null }];
    const prev = [{ id: "pump-fun", name: "Pump", mcap: 90, mcap24: 1, vol24: 8, updated: null }, { id: "letsbonk-fun-ecosystem", name: "Bonk", mcap: 10, mcap24: 1, vol24: 2, updated: null }];
    const r = sectorRotation(now, prev, "t0");
    expect(r.find((x) => x.id === "letsbonk-fun-ecosystem")!.shareShiftPp).toBeCloseTo(10, 9);
  });
  it("labels narrative momentum", () => {
    const n = narrativeMomentum([{ id: "a", name: "A", res: 1, vol24: 1, vch1: 10, vch6: 5, vch24: 1, tx24: 1 }, { id: "b", name: "B", res: 1, vol24: 1, vch1: -10, vch6: -5, vch24: -1, tx24: 1 }]);
    expect(n[0].label).toBe("accelerating"); expect(n[1].label).toBe("fading");
  });
});

describe("report integrity", () => {
  it("canonical JSON ignores key order", () => {
    expect(canonicalJson({ b: 1, a: [1, { d: 2, c: 3 }] })).toBe(canonicalJson({ a: [1, { c: 3, d: 2 }], b: 1 }));
    expect(reportHash({ x: 1, y: 2 })).toBe(reportHash({ y: 2, x: 1 }));
    expect(reportHash({ x: 1 })).not.toBe(reportHash({ x: 2 }));
  });
  it("memo format", () => { expect(memoText("fm-2026120805", "ab".repeat(32))).toBe("gio-flowmap:v1:fm-2026120805:" + "ab".repeat(32)); });
});
