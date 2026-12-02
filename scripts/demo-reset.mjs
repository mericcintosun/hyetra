// Resets the demo to its seed state. Local script, never request-time code.
//
// 1. Deletes fixtures/seed-state.json.
// 2. Re-runs scripts/seed.mjs, which validates lib/data/seed.json and writes the file again.
// 3. Prints what the audience will see.
//
// On-chain reset is a no-op by design: every /hedge/cover click opens a fresh market
// address, and the settled seed market is fixture data, so stale devnet state cannot
// change the demo. A funded demo signer is the only prerequisite.
//
// Usage: npm run demo:reset
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const state = join(root, "fixtures", "seed-state.json");

rmSync(state, { force: true });
console.log("demo:reset: cleared fixtures/seed-state.json");

execFileSync(process.execPath, [join(root, "scripts", "seed.mjs")], { cwd: root, stdio: "inherit" });

console.log("demo:reset: the demo starts with the seed markets from lib/data/seed.json.");
console.log("demo:reset: every /hedge/cover click opens a new market address, so nothing on chain needs resetting.");
