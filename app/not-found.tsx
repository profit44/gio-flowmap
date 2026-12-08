import Link from "next/link";
export default function NotFound() { return <div className="card"><h1>Not found</h1><p className="small muted">That pool or report is not in the Flowmap log or on CoinGecko.</p><Link href="/">Back to overview</Link></div>; }
