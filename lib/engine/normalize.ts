import type { PoolPoint, CategoryPoint, NarrativePoint, GlobalPoint } from "../types";

const num = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};
const n0 = (v: unknown): number => num(v) ?? 0;
const stripNet = (id: string | undefined): string => (id ? id.replace(/^solana_/, "") : "");

interface JsonApiDoc { data?: any[] | any; included?: any[] }

/** Convert a CoinGecko onchain JSON:API pool document into compact PoolPoints. Unknown fields stay null, never guessed. */
export function normalizePools(doc: JsonApiDoc): PoolPoint[] {
  const rows: any[] = Array.isArray(doc.data) ? doc.data : doc.data ? [doc.data] : [];
  const tokens = new Map<string, any>();
  for (const inc of doc.included ?? []) if (inc?.type === "token") tokens.set(inc.id, inc.attributes);
  const out: PoolPoint[] = [];
  for (const p of rows) {
    const at = p?.attributes;
    if (!at?.address || (p.id && !String(p.id).startsWith("solana_"))) continue;
    const rel = p.relationships ?? {};
    const baseId = rel.base_token?.data?.id as string | undefined;
    const quoteId = rel.quote_token?.data?.id as string | undefined;
    const name: string = at.name ?? at.pool_name ?? "";
    const [nameBase, nameQuote] = name.split(" / ");
    const tx = at.transactions ?? {};
    const vol = at.volume_usd ?? {};
    const pc = at.price_change_percentage ?? {};
    out.push({
      a: at.address,
      n: name,
      dex: rel.dex?.data?.id ?? "unknown",
      base: stripNet(baseId),
      quote: stripNet(quoteId),
      bs: tokens.get(baseId ?? "")?.symbol ?? (nameBase ?? "").trim(),
      qs: tokens.get(quoteId ?? "")?.symbol ?? (nameQuote ?? "").replace(/\s+\d+(\.\d+)?%$/, "").trim(),
      created: at.pool_created_at ?? null,
      px: num(at.base_token_price_usd),
      pq: num(at.quote_token_price_usd),
      res: num(at.reserve_in_usd),
      bb: num(at.base_token_balance),
      qb: num(at.quote_token_balance),
      vm5: n0(vol.m5), v1: n0(vol.h1), v6: n0(vol.h6), v24: n0(vol.h24),
      tx1: n0(tx.h1?.buys) + n0(tx.h1?.sells),
      tx24: n0(tx.h24?.buys) + n0(tx.h24?.sells),
      b24: n0(tx.h24?.buys), s24: n0(tx.h24?.sells),
      buyers24: n0(tx.h24?.buyers), sellers24: n0(tx.h24?.sellers),
      ut1: n0(tx.h1?.unique_traders), ut24: n0(tx.h24?.unique_traders),
      pc1: num(pc.h1), pc24: num(pc.h24),
      fdv: num(at.fdv_usd), mcap: num(at.market_cap_usd),
      lock: num(at.locked_liquidity_percentage),
    });
  }
  return out;
}

export function normalizeCategories(rows: any[], ids: string[]): CategoryPoint[] {
  const want = new Set(ids);
  return (rows ?? []).filter((c) => want.has(c.id)).map((c) => ({
    id: c.id, name: c.name, mcap: num(c.market_cap), mcap24: num(c.market_cap_change_24h), vol24: num(c.volume_24h), updated: c.updated_at ?? null,
  }));
}

export function normalizeNarratives(doc: JsonApiDoc): NarrativePoint[] {
  const rows: any[] = Array.isArray(doc.data) ? doc.data : [];
  return rows.map((c) => {
    const at = c.attributes ?? {};
    const vc = at.volume_change_percentage ?? {};
    return { id: c.id, name: at.name ?? c.id, res: num(at.reserve_in_usd), vol24: num(at.h24_volume_usd), vch1: num(vc.h1), vch6: num(vc.h6), vch24: num(vc.h24), tx24: num(at.h24_tx_count) };
  });
}

export function normalizeGlobal(doc: any): GlobalPoint {
  const d = doc?.data ?? {};
  return {
    mcap: num(d.total_market_cap?.usd),
    mcapChange24: num(d.market_cap_change_percentage_24h_usd),
    vol24: num(d.total_volume?.usd),
    solDominance: num(d.market_cap_percentage?.sol),
  };
}
