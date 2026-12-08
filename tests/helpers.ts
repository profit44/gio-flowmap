import type { PoolPoint, HistPoint } from "../lib/types";
export const pool = (o: Partial<PoolPoint> = {}): PoolPoint => ({
  a: "PooL1111111111111111111111111111111111111111", n: "TEST / SOL", dex: "pumpswap", base: "Base111111111111111111111111111111111111111", quote: "So11111111111111111111111111111111111111112",
  bs: "TEST", qs: "SOL", created: "2026-12-01T00:00:00Z", px: 1, pq: 100, res: 100_000, bb: 50_000, qb: 500,
  vm5: 500, v1: 10_000, v6: 50_000, v24: 200_000, tx1: 100, tx24: 2_000, b24: 1_000, s24: 1_000, buyers24: 400, sellers24: 350, ut1: 60, ut24: 600,
  pc1: 0, pc24: 0, fdv: 1_000_000, mcap: null, lock: null, ...o,
});
export const hp = (t: string, res: number | null, v1: number, tx1: number, px: number | null, bb: number | null, qb: number | null): HistPoint => [t, res, v1, v1 * 10, tx1, px, bb, qb, 50];
