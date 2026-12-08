"use client";
import { useState } from "react";
export function CopyText({ text, label = "Copy summary" }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return <button className="btn ghost" onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); } catch { /* clipboard blocked */ } }}>{ok ? "Copied" : label}</button>;
}
