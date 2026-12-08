/** Compact, timestamped observation of one Solana pool, taken from CoinGecko onchain (GeckoTerminal) data. */
export interface PoolPoint {
  a: string; // pool address
  n: string; // pool name, e.g. "BONK / SOL"
  dex: string; // GeckoTerminal dex id
  base: string; // base token mint
  quote: string; // quote token mint
  bs: string; // base symbol
  qs: string; // quote symbol
  created: string | null; // pool_created_at (ISO)
  px: number | null; // base token price USD
  pq: number | null; // quote token price USD
  res: number | null; // reserve_in_usd
  bb: number | null; // base token balance in pool (composition)
  qb: number | null; // quote token balance in pool (composition)
  vm5: number; v1: number; v6: number; v24: number; // volume USD
  tx1: number; tx24: number; // buys + sells
  b24: number; s24: number; // buys / sells (count)
  buyers24: number; sellers24: number; ut1: number; ut24: number; // unique wallets
  pc1: number | null; pc24: number | null; // price change %
  fdv: number | null; mcap: number | null;
  lock: number | null; // locked_liquidity_percentage
}

/** One stored history point per pool per snapshot (array for compactness). */
export type HistPoint = [t: string, res: number | null, v1: number, v24: number, tx1: number, px: number | null, bb: number | null, qb: number | null, ut1: number];

export interface SourceRecord { endpoint: string; fetchedAt: string; status: number; ms: number; cached?: boolean }

export interface CategoryPoint { id: string; name: string; mcap: number | null; mcap24: number | null; vol24: number | null; updated: string | null }
export interface NarrativePoint { id: string; name: string; res: number | null; vol24: number | null; vch1: number | null; vch6: number | null; vch24: number | null; tx24: number | null }
export interface GlobalPoint { mcap: number | null; mcapChange24: number | null; vol24: number | null; solDominance: number | null }

export interface Snapshot {
  v: 1;
  t: string; // collection time ISO (UTC)
  sources: SourceRecord[];
  pools: PoolPoint[];
  categories: CategoryPoint[];
  narratives: NarrativePoint[];
  global: GlobalPoint;
  solDaily: [number, number][]; // [ms, price] last 30d daily from /coins/solana/market_chart
}

export type CohortStatus = "active" | "thin" | "dead" | "migrated" | "missing";
export interface CohortEntry {
  a: string; base: string; dex: string; n: string; created: string; firstSeen: string; res0: number | null;
  checks: Partial<Record<"h1" | "h6" | "h24", { t: string; status: CohortStatus; res: number | null; tx1: number; migratedTo?: string }>>;
}
