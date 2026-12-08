import { describe, it, expect, beforeEach } from "vitest";
import { cg, sourceLog, isSolanaAddress, CoinGeckoError } from "../lib/cg/client";
import { onchainQuoteCheck } from "../lib/solana/rpc";

const res = (status: number, body: unknown, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });

describe("CoinGecko client", () => {
  beforeEach(() => { process.env.COINGECKO_API_KEY = "test-key-not-real"; sourceLog.length = 0; });
  it("retries a 429 honouring Retry-After, then caches the result", async () => {
    let calls = 0; const seen: string[] = [];
    const f = (async (url: string, init: any) => { calls++; seen.push(init.headers["x-cg-pro-api-key"]); return calls === 1 ? res(429, {}, { "retry-after": "0" }) : res(200, { ok: true }); }) as any;
    const path = "/ping-" + Math.random();
    expect(await cg(path, { fetchImpl: f })).toEqual({ ok: true });
    expect(await cg(path, { fetchImpl: f })).toEqual({ ok: true });
    expect(calls).toBe(2);
    expect(seen.every((h) => h === "test-key-not-real")).toBe(true);
    expect(JSON.stringify(sourceLog)).not.toContain("test-key-not-real");
  });
  it("throws a typed error on 404 without retrying", async () => {
    let calls = 0;
    await expect(cg("/missing-" + Math.random(), { fetchImpl: (async () => { calls++; return res(404, {}); }) as any })).rejects.toBeInstanceOf(CoinGeckoError);
    expect(calls).toBe(1);
  });
  it("refuses to run without a server-side key", async () => {
    delete process.env.COINGECKO_API_KEY;
    await expect(cg("/x")).rejects.toThrow(/not configured/);
  });
  it("validates Solana addresses", () => {
    expect(isSolanaAddress("So11111111111111111111111111111111111111112")).toBe(true);
    expect(isSolanaAddress("../../etc/passwd")).toBe(false);
    expect(isSolanaAddress("0OIl" + "1".repeat(40))).toBe(false);
  });
});

describe("on-chain quote check", () => {
  it("reads a quote vault owned by the pool and compares with CoinGecko", async () => {
    const f = (async (_u: string, init: any) => {
      const m = JSON.parse(init.body).method;
      if (m === "getAccountInfo") return res(200, { result: { context: { slot: 42 }, value: { owner: "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA", lamports: 1 } } });
      return res(200, { result: { value: [{ account: { data: { parsed: { info: { tokenAmount: { uiAmount: 102 } } } } } }] } });
    }) as any;
    const r = await onchainQuoteCheck("PooL1111111111111111111111111111111111111111", "So11111111111111111111111111111111111111112", 100, "http://rpc", f);
    expect(r.programName).toBe("PumpSwap AMM"); expect(r.onchainQuote).toBe(102); expect(r.diffPct).toBeCloseTo(2, 6); expect(r.slot).toBe(42);
  });
  it("says 'not verifiable' instead of guessing when the vault is under a PDA", async () => {
    const f = (async (_u: string, init: any) => JSON.parse(init.body).method === "getAccountInfo" ? res(200, { result: { context: { slot: 1 }, value: { owner: "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8", lamports: 1 } } }) : res(200, { result: { value: [] } })) as any;
    const r = await onchainQuoteCheck("PooL1111111111111111111111111111111111111111", "So11111111111111111111111111111111111111112", 100, "http://rpc", f);
    expect(r.onchainQuote).toBeNull(); expect(r.note).toMatch(/not verifiable/);
  });
});
