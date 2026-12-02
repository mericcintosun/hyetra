// Deterministic seed for Hyetra. Reads lib/data/seed.json (the same records the app
// renders), validates them and writes fixtures/seed-state.json with a stable key
// order. No clock and no randomness, so two runs produce identical bytes.
//
// Usage: npm run seed
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "lib", "data", "seed.json");
const out = join(root, "fixtures", "seed-state.json");

const KEY_ORDER = [
  "id",
  "event",
  "organizer",
  "venue",
  "city",
  "country",
  "lat",
  "lon",
  "date",
  "thresholdMm",
  "members",
  "membersAbove",
  "modelNow",
  "marketPrice",
  "liquidityL0",
  "volumeUsdc",
  "trades",
  "organizerLossUsdc",
  "status",
  "observedMm",
  "openedAt",
  "marketAddress",
];
const STATUSES = new Set(["open", "resolved-yes", "resolved-no"]);

const markets = JSON.parse(readFileSync(src, "utf8"));
const errors = [];

if (!Array.isArray(markets) || markets.length === 0) {
  errors.push("seed.json must be a non-empty array");
}

const seen = new Set();
for (const [i, m] of (Array.isArray(markets) ? markets : []).entries()) {
  const at = `market ${i} (${m && m.id})`;
  if (typeof m.id !== "string" || m.id === "") errors.push(`${at}: missing id`);
  else if (seen.has(m.id)) errors.push(`${at}: duplicate id`);
  else seen.add(m.id);
  if (!STATUSES.has(m.status)) errors.push(`${at}: unknown status ${m.status}`);
  if (!Number.isInteger(m.members) || m.members <= 0) errors.push(`${at}: members must be a positive integer`);
  if (!Number.isInteger(m.membersAbove) || m.membersAbove < 0 || m.membersAbove > m.members) {
    errors.push(`${at}: membersAbove must be between 0 and members`);
  }
  for (const k of ["modelNow", "marketPrice"]) {
    if (typeof m[k] !== "number" || m[k] < 0 || m[k] > 1) errors.push(`${at}: ${k} must be in 0..1`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(m.date)) errors.push(`${at}: date must be YYYY-MM-DD`);
  if (m.status !== "open" && typeof m.observedMm !== "number") errors.push(`${at}: settled market needs observedMm`);
  for (const k of Object.keys(m)) {
    if (!KEY_ORDER.includes(k)) errors.push(`${at}: unexpected key ${k}`);
  }
}

if (errors.length > 0) {
  console.error(`seed: ${errors.length} problem(s) in lib/data/seed.json`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}

const ordered = markets.map((m) => {
  const o = {};
  for (const k of KEY_ORDER) if (m[k] !== undefined) o[k] = m[k];
  return o;
});

const state = {
  source: "lib/data/seed.json",
  counts: {
    total: ordered.length,
    open: ordered.filter((m) => m.status === "open").length,
    settled: ordered.filter((m) => m.status !== "open").length,
  },
  markets: ordered,
};

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${JSON.stringify(state, null, 2)}\n`, "utf8");
console.log(`seed: wrote ${ordered.length} markets (${state.counts.open} open, ${state.counts.settled} settled) to fixtures/seed-state.json`);
