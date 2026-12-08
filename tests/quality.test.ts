import { describe, it, expect } from "vitest";
import top from "./fixtures/cg-solana-top-pools-2026-12-08.json";
import detail from "./fixtures/cg-pool-composition-2026-12-08.json";
import { normalizePools } from "../lib/engine/normalize";
import { scoreVolumeQuality, summarizeQuality } from "../lib/engine/quality";
import { pool } from "./helpers";

describe("volume quality", () => {
  it("scores a healthy pool as organic with no flags", () => {
    const q = scoreVolumeQuality(pool());
    expect(q.tier).toBe("organic"); expect(q.flags).toHaveLength(0);
  });
  it("flags the real look-alike USDT/USDT pool from the recorded top-pools response", () => {
    const p = normalizePools(top as any).find((x) => x.a === "EDJdCNijPJwEL28mHWQteNDoRC1RfZG1iqB5XezW9bp7")!;
    const q = scoreVolumeQuality(p);
    expect(q.tier).toBe("suspect");
    expect(q.flags.map((f) => f.code)).toEqual(expect.arrayContaining(["mirror_pair", "homoglyph_symbol", "implausible_reserve"]));
  });
  it("flags a hollow pool (recorded QRL/SOL: $32M volume on ~$6 liquidity)", () => {
    const q = scoreVolumeQuality(normalizePools(detail as any)[0]);
    expect(q.tier).toBe("suspect");
    expect(q.flags.map((f) => f.code)).toEqual(expect.arrayContaining(["extreme_turnover", "hollow_pool", "sellers_missing"]));
  });
  it("always treats an implausible reserve as suspect so it never enters flow totals", () => {
    const q = scoreVolumeQuality(pool({ res: 1.75e9, fdv: 5e9, ut24: 120, tx24: 1000 }));
    expect(q.flags.map((f) => f.code)).toContain("implausible_reserve");
    expect(q.tier).toBe("suspect");
  });
  it("summary shares add up", () => {
    const pts = normalizePools(top as any);
    const s = summarizeQuality(pts, pts.map(scoreVolumeQuality));
    expect(s.suspectV24 + s.mixedV24 + s.organicV24).toBeCloseTo(s.totalV24, 3);
  });
});
