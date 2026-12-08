import { Keypair } from "@solana/web3.js";
import { writeFileSync } from "node:fs";
const kp = Keypair.generate();
writeFileSync(process.argv[2], JSON.stringify(Array.from(kp.secretKey)), { mode: 0o600 });
console.log(kp.publicKey.toBase58());
