import { describe, it, expect } from "vitest";
import top from "./fixtures/cg-solana-top-pools-2026-12-08.json";
import detail from "./fixtures/cg-pool-composition-2026-12-08.json";
import cats from "./fixtures/cg-categories-solana-2026-12-08.json";
import oncats from "./fixtures/cg-onchain-categories-2026-12-08.json";
import { normalizePools, normalizeCategories, normalizeNarratives } from "../lib/engine/normalize";

describe("normalize (recorded CoinGecko responses, 8 Dec 2026)", () => {
  it("parses every Solana pool from /onchain/networks/solana/pools", () => {
    const pts = normalizePools(top as any);
    expect(pts.length).toBe((top as any).data.length);
    for (const p of pts) { expect(p.a).toMatch(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/); expect(Number.isFinite(p.v24)).toBe(true); expect(p.dex).not.toBe("unknown"); }
  });
  it("reads composition balances when include_composition=true", () => {
    const [p] = normalizePools(detail as any);
    expect(p.bb).not.toBeNull(); expect(p.qb).not.toBeNull(); expect(p.qs).toBe("SOL");
  });
  it("keeps unknown values null instead of inventing them", () => {
    const [p] = normalizePools({ data: [{ id: "solana_x", attributes: { address: "11111111111111111111111111111111", name: "A / B" }, relationships: {} }] });
    expect(p.res).toBeNull(); expect(p.px).toBeNull(); expect(p.v24).toBe(0); expect(p.bs).toBe("A"); expect(p.qs).toBe("B");
  });
  it("drops pools from other networks", () => {
    expect(normalizePools({ data: [{ id: "eth_0xabc", attributes: { address: "0xabc" } }] })).toHaveLength(0);
  });
  it("filters Solana categories and parses narratives", () => {
    const c = normalizeCategories(cats as any, ["pump-fun", "solana-meme-coins"]);
    expect(c.map((x) => x.id).sort()).toEqual(["pump-fun", "solana-meme-coins"]);
    const n = normalizeNarratives(oncats as any);
    expect(n.length).toBeGreaterThan(10); expect(n[0].vol24).not.toBeNull();
  });
});
