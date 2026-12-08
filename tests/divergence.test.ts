import { describe, it, expect } from "vitest";
import { detectDivergence, kInvariant, pickBaseline } from "../lib/engine/divergence";
import { pool, hp } from "./helpers";

const NOW = "2026-12-08T10:00:00Z";
describe("liquidity divergence", () => {
  it("fires when 1h volume triples while liquidity drops 30%, and attributes LP withdrawal", () => {
    const hist = [hp("2026-12-08T09:00:00Z", 100_000, 10_000, 100, 1, 50_000, 500)];
    const a = detectDivergence(pool({ res: 70_000, v1: 30_000, tx1: 300, px: 1, bb: 35_000, qb: 350 }), NOW, hist)!;
    expect(a).not.toBeNull();
    expect(a.measures.reserveChangePct).toBeCloseTo(-30, 5);
    expect(a.measures.volume1hRatio).toBeCloseTo(3, 5);
    expect(a.cause).toBe("lp_withdrawal");
    expect(a.baseline.t).toBe("2026-12-08T09:00:00Z");
    expect(a.measures.minutesApart).toBe(60);
  });
  it("does not blame LPs for pure swaps on a constant-product pool", () => {
    const x0 = 50_000, y0 = 500, k = x0 * y0; const y1 = 350, x1 = k / y1; // traders sold base, drained quote
    expect(kInvariant(x1, y1)).toBeCloseTo(kInvariant(x0, y0)!, 6);
    const px1 = 0.5;
    const hist = [hp("2026-12-08T09:00:00Z", 100_000, 10_000, 100, 1, x0, y0)];
    const a = detectDivergence(pool({ res: x1 * px1 + y1 * 100, v1: 40_000, tx1: 400, px: px1, bb: x1, qb: y1 }), NOW, hist)!;
    expect(a.cause).toBe("one_sided_drain");
  });
  it("labels price-only drops as price markdown", () => {
    const hist = [hp("2026-12-08T09:00:00Z", 100_000, 10_000, 100, 1, 50_000, 500)];
    const a = detectDivergence(pool({ res: 75_000, v1: 20_000, px: 0.5, bb: 50_000, qb: 500 }), NOW, hist)!;
    expect(a.cause).toBe("price_markdown");
  });
  it("returns null without a 40–180 min baseline (no fabricated history)", () => {
    expect(detectDivergence(pool({ res: 10_000, v1: 90_000 }), NOW, [])).toBeNull();
    expect(detectDivergence(pool({ res: 10_000, v1: 90_000 }), NOW, [hp("2026-12-08T09:50:00Z", 100_000, 1000, 10, 1, 1, 1)])).toBeNull();
  });
  it("never uses a point at or after now (no look-ahead)", () => {
    const future = hp("2026-12-08T10:30:00Z", 1_000_000, 1, 1, 1, 1, 1);
    expect(pickBaseline([future], NOW, 0, 1000, 60)).toBeNull();
    expect(detectDivergence(pool({ res: 70_000, v1: 30_000 }), NOW, [future])).toBeNull();
  });
  it("ignores small pools, small volume and liquidity drops under 15%", () => {
    const h = (res: number) => [hp("2026-12-08T09:00:00Z", res, 10_000, 100, 1, 50_000, 500)];
    expect(detectDivergence(pool({ res: 5_000, v1: 30_000 }), NOW, h(10_000))).toBeNull();
    expect(detectDivergence(pool({ res: 90_000, v1: 30_000 }), NOW, h(100_000))).toBeNull();
    expect(detectDivergence(pool({ res: 50_000, v1: 4_000, tx1: 1000 }), NOW, h(100_000))).toBeNull();
  });
  it("requires volume or trades to actually rise", () => {
    const hist = [hp("2026-12-08T09:00:00Z", 100_000, 10_000, 100, 1, 50_000, 500)];
    expect(detectDivergence(pool({ res: 50_000, v1: 12_000, tx1: 120 }), NOW, hist)).toBeNull();
  });
});
