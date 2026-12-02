// Live proof for Hyetra. Runs three checks against real services and writes what
// actually happened between the PROOF markers in README.md (and SUBMISSION.md when
// it exists). It never invents output: a check that cannot run says why.
//
//   ensemble  a real Open-Meteo Ensemble request for a fixed venue (Göreme) three days out
//   devnet    the current slot and whether the pm-AMM program id is executable
//   market    one real pm-AMM open plus a 5 USDC YES buy, only when DEMO_SIGNER_SECRET_KEY is set
//   traction  the demo signer's devnet transaction count (lib/traction.ts), only when DEMO_SIGNER_SECRET_KEY is set
//
// Usage: npm run proof (after npm install). Finishes in under 2 minutes and always exits 0.
// The TypeScript core is loaded through tsx, so the proof runs the same code as the app,
// including lib/config.ts as the only reader of environment variables.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const VENUE = { name: "Göreme, Nevşehir, Türkiye", lat: 38.643, lon: 34.829 };
const THRESHOLD_MM = 5;
const BUY_USDC = 5;

function isoDayFromNow(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} took longer than ${Math.round(ms / 1000)} s`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** A short, safe reason: CoreError hints are ours; anything else is reduced to its class name. */
function reason(e) {
  if (e && typeof e === "object" && "code" in e && "hint" in e) return `${e.code}: ${e.hint}`;
  if (e instanceof Error && /took longer than/.test(e.message)) return e.message;
  return e instanceof Error ? `${e.name} (details kept out of the proof)` : "unknown failure";
}

const stamp = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");

async function loadCore() {
  const { tsImport } = await import("tsx/esm/api");
  // A .ts file in a package without "type": "module" may load as CommonJS, with its
  // exports under `default`; merge both views so named access works either way.
  const load = async (p) => {
    const m = await tsImport(join(root, p), import.meta.url);
    const d = m.default && typeof m.default === "object" ? m.default : {};
    return { ...d, ...m };
  };
  return {
    config: await load("lib/config.ts"),
    forecast: await load("lib/forecast-seed.ts"),
    // lib/chain-pulse.ts is plain JSON-RPC, so the devnet proof does not load web3.js
    // (and its bigint-buffer native addon). Only the market proof loads it, and only with a signer.
    solana: await load("lib/chain-pulse.ts"),
    flow: await load("lib/flow.ts"),
    traction: await load("lib/traction.ts"),
    loadReal: () => load("lib/adapter-real.ts"),
  };
}

async function proofEnsemble(core, date) {
  const started = Date.now();
  const seed = await withTimeout(core.forecast.fetchForecastSeed(VENUE.lat, VENUE.lon, date, THRESHOLD_MM), 20_000, "The ensemble request");
  const ms = Date.now() - started;
  const pct = Math.round(seed.share * 100);
  return {
    seed,
    text: `Run ${stamp()}. Open-Meteo Ensemble (${seed.model}) for ${VENUE.name} (${VENUE.lat}, ${VENUE.lon}) on ${date}: ${seed.members} members, ${seed.above} above ${THRESHOLD_MM} mm, share ${pct}%, seed price ${(seed.seedPrice * 100).toFixed(1)}%. Latency ${ms} ms.`,
  };
}

async function proofDevnet(core) {
  const started = Date.now();
  const pulse = await withTimeout(core.solana.getChainPulse(), 25_000, "The devnet read");
  const ms = Date.now() - started;
  const prog = pulse.pmAmmProgram;
  return `Run ${stamp()}. Through ${pulse.rpc}: slot ${pulse.slot}. pm-AMM program ${prog ? prog.id : "(none)"} ${prog?.executable ? "is executable" : "was not found as an executable account"}. Latency ${ms} ms.`;
}

async function proofMarket(core, date, seed) {
  if (!core.config.DEMO_SIGNER_SECRET_KEY) return "Not run in this build: DEMO_SIGNER_SECRET_KEY is not configured.";
  const { realAdapter } = await core.loadReal();
  const started = Date.now();
  const input = {
    placeName: VENUE.name,
    lat: VENUE.lat,
    lon: VENUE.lon,
    date,
    thresholdMm: THRESHOLD_MM,
    lossUsdc: 400,
    seed,
    L0: core.flow.DEFAULT_L0,
  };
  const opened = await withTimeout(realAdapter.openMarket(input), 50_000, "The market open");
  const openMs = Date.now() - started;
  const lines = [
    `Run ${stamp()}. Opened a pm-AMM market on devnet for ${VENUE.name} on ${date} at ${(seed.seedPrice * 100).toFixed(1)}% (${opened.seedMode} seed) in ${openMs} ms.`,
    `Market: ${opened.marketAddress} (${opened.marketExplorerUrl}).`,
    `Open signature: ${opened.signature ?? "none returned"}${opened.explorerUrl ? ` (${opened.explorerUrl})` : ""}.`,
  ];
  try {
    const buyStarted = Date.now();
    const bought = await withTimeout(realAdapter.buy(opened.marketAddress, BUY_USDC), 25_000, "The YES buy");
    lines.push(`YES buy of ${BUY_USDC} USDC: ${bought.signature ?? "no signature returned"}${bought.explorerUrl ? ` (${bought.explorerUrl})` : ""}, ${Date.now() - buyStarted} ms.`);
  } catch (e) {
    lines.push(`YES buy of ${BUY_USDC} USDC failed: ${reason(e)}.`);
  }
  return lines.join(" ");
}

function writeBlocks(results) {
  const files = ["README.md", "SUBMISSION.md"].map((f) => join(root, f)).filter((f) => existsSync(f));
  for (const file of files) {
    let text = readFileSync(file, "utf8");
    let changed = false;
    for (const [name, body] of Object.entries(results)) {
      const begin = `<!-- PROOF:BEGIN ${name} -->`;
      const end = `<!-- PROOF:END ${name} -->`;
      const i = text.indexOf(begin);
      const j = text.indexOf(end);
      if (i === -1 || j === -1 || j < i) continue;
      text = `${text.slice(0, i + begin.length)}\n${body}\n${text.slice(j)}`;
      changed = true;
    }
    if (changed) writeFileSync(file, text);
  }
}

async function main() {
  const date = isoDayFromNow(3);
  const results = {};
  let core;
  try {
    core = await loadCore();
  } catch (e) {
    const msg = `Not run in this build: the TypeScript core could not be loaded through tsx (${reason(e)}).`;
    results.ensemble = msg;
    results.devnet = msg;
    results.market = msg;
  }

  let seed = null;
  if (core) {
    try {
      const r = await proofEnsemble(core, date);
      seed = r.seed;
      results.ensemble = r.text;
    } catch (e) {
      results.ensemble = `Run ${stamp()}. Failed: ${reason(e)}`;
    }
    try {
      results.devnet = await proofDevnet(core);
    } catch (e) {
      results.devnet = `Run ${stamp()}. Failed: ${reason(e)}`;
    }
    if (!core.config.DEMO_SIGNER_SECRET_KEY) {
      results.market = "Not run in this build: DEMO_SIGNER_SECRET_KEY is not configured.";
    } else if (!seed) {
      results.market = `Run ${stamp()}. Not attempted: the ensemble proof failed, so there is no forecast price to open at.`;
    } else {
      try {
        results.market = await proofMarket(core, date, seed);
      } catch (e) {
        results.market = `Run ${stamp()}. Failed: ${reason(e)}`;
      }
    }
  }

  // Traction (pm-AMM bounty): a real read of the demo signer's devnet transactions, which
  // are the markets this app opened and the buys it placed. Runs after the market proof so a
  // fresh open is counted. Without a signer there is nothing the app put on chain to count.
  if (!core) {
    results.traction = "Not run in this build: the TypeScript core could not be loaded through tsx.";
  } else if (!core.config.DEMO_SIGNER_SECRET_KEY) {
    results.traction =
      "Not run in this build: DEMO_SIGNER_SECRET_KEY is not configured, so this deployment opened no market on chain and there is nothing to count.";
  } else {
    try {
      const t = await withTimeout(core.traction.getSignerTraction(), 20_000, "The traction read");
      const latest = t.latestBlockTime ? new Date(t.latestBlockTime * 1000).toISOString().replace(/\.\d+Z$/, "Z") : "none";
      results.traction = `Run ${stamp()}. Demo signer ${t.address}: ${t.capped ? "at least " : ""}${t.succeeded} successful devnet transactions (market opens, YES buys and token account setup), ${t.failed} failed, latest at ${latest}. Counted with getSignaturesForAddress; pm-AMM volume and fees are not decoded.`;
    } catch (e) {
      results.traction = `Run ${stamp()}. Failed: ${reason(e)}`;
    }
  }

  writeBlocks(results);
  for (const name of ["ensemble", "devnet", "market", "traction"]) console.log(`proof ${name}: ${results[name]}`);
}

main()
  .catch((e) => console.log(`proof: stopped early (${reason(e)})`))
  .finally(() => process.exit(0));
