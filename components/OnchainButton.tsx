"use client";
import { useState } from "react";

export function OnchainButton({ pool, quote, cgQuote }: { pool: string; quote: string; cgQuote: number | null }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [res, setRes] = useState<any>(null);
  const run = async () => {
    setState("loading");
    try {
      const r = await fetch(`/api/onchain/${pool}?quote=${quote}${cgQuote != null ? "&cgQuote=" + cgQuote : ""}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setRes(j); setState("done");
    } catch (e) { setRes({ error: (e as Error).message }); setState("error"); }
  };
  return (
    <div>
      <button onClick={run} disabled={state === "loading"}>{state === "loading" ? "Reading Solana mainnet…" : "Verify exit liquidity on-chain"}</button>
      {res && !res.error && (
        <div className="kv" style={{ marginTop: 10 }}>
          <div>Slot</div><div className="mono">{res.slot}</div>
          <div>Account exists</div><div>{String(res.exists)}</div>
          <div>Owner program</div><div className="mono">{res.programName ? res.programName + " · " : ""}{res.ownerProgram ?? "n/a"}</div>
          <div>Quote on-chain</div><div>{res.onchainQuote != null ? res.onchainQuote.toLocaleString("en-US") : "not verifiable"} <span className="muted tiny">{res.method}</span></div>
          <div>CoinGecko quote</div><div>{res.coingeckoQuote != null ? res.coingeckoQuote.toLocaleString("en-US") : "n/a"}</div>
          <div>Result</div><div>{res.note}</div>
        </div>
      )}
      {res?.error && <p className="small down">{res.error}</p>}
    </div>
  );
}
