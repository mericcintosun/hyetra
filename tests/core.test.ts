// Core tests: pure functions only, no network and no chain.
// Run with `npm test` (tsx --test tests/*.test.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fail, statusFor, toApiError, CoreError, ERROR_CODES } from "@/lib/errors";
import { ensembleShare, SEED_PRICE_MAX, SEED_PRICE_MIN, seedPrice, toRawUsdc } from "@/lib/market-math";
import { costToCover, costToMovePrice, normCdf, normInv, poolAtPrice, quoteBuyYes } from "@/lib/pmamm";
import { withIdempotency } from "@/lib/idempotency";
import { BuyResultSchema, BuySchema, ClaimSchema, MarketIdSchema, OpenMarketSchema } from "@/lib/schemas";
import { feeFromQuery, getPriorityFeeEstimate, parsePriorityFee, priorityFeeCacheKey, priorityFeeLine } from "@/lib/helius";
import { boardRow, GAP_ALERT, gapBadge } from "@/lib/data";
import { isHedgeRoute, isStep } from "@/lib/flow";
import type { RainMarket } from "@/lib/types";
import { classifyTxError, deriveWalletState, networkOk, WALLET_STATES } from "@/lib/wallet-state";

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);

/* Five fixed ensemble inputs to { share, seedPrice } ------------------------ */

test("ensemble: 19 of 51 members above 5 mm opens at 37%", () => {
  const totals = [...Array(19).fill(8.4), ...Array(32).fill(1.2)];
  const s = ensembleShare(totals, 5);
  assert.equal(s.members, 51);
  assert.equal(s.above, 19);
  near(s.share, 19 / 51);
  near(s.seedPrice, 19 / 51);
  assert.equal(Math.round(s.seedPrice * 100), 37);
});

test("ensemble: a dry ensemble clamps up to SEED_PRICE_MIN", () => {
  const s = ensembleShare(Array(51).fill(0), 5);
  assert.equal(s.above, 0);
  assert.equal(s.share, 0);
  assert.equal(s.seedPrice, SEED_PRICE_MIN);
});

test("ensemble: a soaked ensemble clamps down to SEED_PRICE_MAX", () => {
  const s = ensembleShare(Array(51).fill(30), 5);
  assert.equal(s.share, 1);
  assert.equal(s.seedPrice, SEED_PRICE_MAX);
});

test("ensemble: a member exactly on the line does not count (strictly above)", () => {
  const s = ensembleShare([5, 5, 5.1, 4.9, 12], 5);
  assert.equal(s.members, 5);
  assert.equal(s.above, 2);
  near(s.seedPrice, 0.4);
});

test("ensemble: no members gives share 0 and the floor price", () => {
  const s = ensembleShare([], 5);
  assert.equal(s.members, 0);
  assert.equal(s.share, 0);
  assert.equal(s.seedPrice, SEED_PRICE_MIN);
  assert.equal(seedPrice(3, 0), SEED_PRICE_MIN);
});

test("raw units: USDC to 6 decimal integers, rounded down", () => {
  assert.equal(toRawUsdc(1), BigInt(1_000_000));
  assert.equal(toRawUsdc(152.4371239), BigInt(152_437_123));
  assert.equal(toRawUsdc(-4), BigInt(0));
});

/* pm-AMM math in lib/pmamm.ts ------------------------------------------------ */

test("pmamm: normInv inverts normCdf", () => {
  for (const p of [0.02, 0.2, 0.37, 0.5, 0.8, 0.98]) near(normCdf(normInv(p)), p, 1e-6);
});

test("pmamm: a seeded pool prices YES at the seed", () => {
  const pool = poolAtPrice(0.37, 300);
  near(normCdf((pool.y - pool.x) / pool.L), 0.37, 1e-6);
});

test("pmamm: quoteBuyYes moves the price up and fills between before and after", () => {
  const q = quoteBuyYes(0.37, 300, 100);
  assert.equal(q.usdcIn, 100);
  assert.ok(q.yesOut > 100, "100 USDC at 37% buys more than 100 YES");
  assert.ok(q.priceAfter > q.priceBefore);
  assert.ok(q.avgPrice > q.priceBefore && q.avgPrice < q.priceAfter);
  assert.equal(q.payoutIfRain, q.yesOut);
});

test("pmamm: quoteBuyYes with zero or negative USDC buys nothing", () => {
  const q = quoteBuyYes(0.37, 300, -5);
  assert.equal(q.usdcIn, 0);
  near(q.yesOut, 0, 1e-6);
});

test("pmamm: costToCover buys enough YES to pay the loss", () => {
  const q = costToCover(0.37, 300, 400);
  near(q.yesOut, 400, 0.01);
  assert.ok(q.usdcIn > 0.37 * 400 && q.usdcIn < 400);
});

test("pmamm: costToMovePrice pulls a 50% pool to the forecast on the right side", () => {
  const up = costToMovePrice(0.5, 0.7, 300);
  assert.equal(up.side, "yes");
  near(quoteBuyYes(0.5, 300, up.usdcIn).priceAfter, 0.7, 1e-4);
  const down = costToMovePrice(0.5, 0.2, 300);
  assert.equal(down.side, "no");
  near(1 - quoteBuyYes(0.5, 300, down.usdcIn).priceAfter, 0.2, 1e-4);
  assert.equal(costToMovePrice(0.5, 0.5, 300).usdcIn, 0);
});

/* Schemas --------------------------------------------------------------------- */

const KEY = "3f1c2b7e-9a4d-4c1e-8b2a-5d6e7f809a1b";
const goodOpen = { lat: 38.64, lon: 34.83, date: "2026-12-13", thresholdMm: 5, lossUsdc: 400, placeName: "Göreme, Nevşehir, Türkiye", idempotencyKey: KEY };

test("schema: OpenMarketSchema accepts the Göreme demo body", () => {
  assert.equal(OpenMarketSchema.safeParse(goodOpen).success, true);
});

test("schema: OpenMarketSchema rejects bad fields", () => {
  for (const bad of [
    { ...goodOpen, lat: 91 },
    { ...goodOpen, lon: "34.8" },
    { ...goodOpen, date: "13/12/2026" },
    { ...goodOpen, date: "2026-02-30" },
    { ...goodOpen, thresholdMm: 0 },
    { ...goodOpen, lossUsdc: -1 },
    { ...goodOpen, placeName: "   " },
    { ...goodOpen, idempotencyKey: undefined },
    { ...goodOpen, idempotencyKey: "short" },
    { ...goodOpen, idempotencyKey: "has spaces in it" },
    {},
  ]) {
    assert.equal(OpenMarketSchema.safeParse(bad).success, false, JSON.stringify(bad));
  }
});

test("schema: BuySchema needs a positive, capped usdcIn and a key", () => {
  assert.equal(BuySchema.safeParse({ usdcIn: 152.4, idempotencyKey: KEY }).success, true);
  assert.equal(BuySchema.safeParse({ usdcIn: 152.4 }).success, false);
  assert.equal(BuySchema.safeParse({ usdcIn: 0, idempotencyKey: KEY }).success, false);
  assert.equal(BuySchema.safeParse({ usdcIn: 1_000_000, idempotencyKey: KEY }).success, false);
  assert.equal(BuySchema.safeParse({}).success, false);
});

test("schema: ClaimSchema needs exactly a valid idempotency key", () => {
  assert.equal(ClaimSchema.safeParse({ idempotencyKey: KEY }).success, true);
  assert.equal(ClaimSchema.safeParse({ idempotencyKey: "abc_DEF-123" }).success, true);
  assert.equal(ClaimSchema.safeParse({}).success, false);
  assert.equal(ClaimSchema.safeParse({ idempotencyKey: "x".repeat(65) }).success, false);
});

/* Idempotency ------------------------------------------------------------------ */

test("idempotency: the same key runs once, concurrent and repeated calls share the result", async () => {
  let runs = 0;
  const run = async () => {
    runs += 1;
    await new Promise((r) => setTimeout(r, 5));
    return { market: "M1", n: runs };
  };
  const [a, b] = await Promise.all([withIdempotency("open", "same-key-001", run), withIdempotency("open", "same-key-001", run)]);
  const c = await withIdempotency("open", "same-key-001", run);
  assert.equal(runs, 1);
  assert.deepEqual(a, { market: "M1", n: 1 });
  assert.equal(a, b);
  assert.equal(c, a);
  // Another scope with the same key is a different action.
  await withIdempotency("buy:M1", "same-key-001", run);
  assert.equal(runs, 2);
});

test("idempotency: a failed run is not cached, so the retry runs again", async () => {
  let runs = 0;
  const flaky = async () => {
    runs += 1;
    if (runs === 1) throw new Error("devnet timeout");
    return "sig-2";
  };
  await assert.rejects(withIdempotency("claim:x", "retry-key-001", flaky));
  assert.equal(await withIdempotency("claim:x", "retry-key-001", flaky), "sig-2");
  assert.equal(runs, 2);
  assert.equal(await withIdempotency("claim:x", "retry-key-001", flaky), "sig-2");
  assert.equal(runs, 2);
});

test("schema: MarketIdSchema takes draft, slugs and base58, rejects paths", () => {
  assert.equal(MarketIdSchema.safeParse("draft").success, true);
  assert.equal(MarketIdSchema.safeParse("alsancak-harbour-fair").success, true);
  assert.equal(MarketIdSchema.safeParse("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y").success, true);
  assert.equal(MarketIdSchema.safeParse("../etc").success, false);
  assert.equal(MarketIdSchema.safeParse("").success, false);
});

/* Wallet state machine --------------------------------------------------------- */

test("wallet: the union has all eight states", () => {
  assert.deepEqual(
    [...WALLET_STATES].sort(),
    ["connecting", "disconnected", "idle", "tx-confirmed", "tx-failed", "tx-pending", "tx-rejected", "wrong-network"]
  );
});

test("wallet: networkOk is false only when chains are listed and devnet is missing", () => {
  assert.equal(networkOk(undefined), true);
  assert.equal(networkOk([]), true);
  assert.equal(networkOk(["solana:mainnet", "solana:devnet"]), true);
  assert.equal(networkOk(["solana:mainnet"]), false);
});

test("wallet: deriveWalletState covers wallet flags and the action lifecycle", () => {
  const base = { connecting: false, connected: false, chains: null, txPhase: "none" as const };
  assert.equal(deriveWalletState(base), "disconnected");
  assert.equal(deriveWalletState({ ...base, connecting: true }), "connecting");
  assert.equal(deriveWalletState({ ...base, connected: true, chains: ["solana:mainnet"] }), "wrong-network");
  assert.equal(deriveWalletState({ ...base, connected: true, chains: ["solana:devnet"] }), "idle");
  // The demo signer runs without a wallet, so the lifecycle wins over "disconnected".
  assert.equal(deriveWalletState({ ...base, txPhase: "pending" }), "tx-pending");
  assert.equal(deriveWalletState({ ...base, txPhase: "confirmed" }), "tx-confirmed");
  assert.equal(deriveWalletState({ ...base, txPhase: "rejected" }), "tx-rejected");
  assert.equal(deriveWalletState({ ...base, connected: true, txPhase: "failed" }), "tx-failed");
});

test("wallet: classifyTxError splits a closed wallet from a failed transaction", () => {
  const named = new Error("x");
  named.name = "WalletSignTransactionError";
  assert.equal(classifyTxError(named), "tx-rejected");
  assert.equal(classifyTxError(new Error("User rejected the request.")), "tx-rejected");
  assert.equal(classifyTxError({ code: 4001, message: "denied" }), "tx-rejected");
  assert.equal(classifyTxError(new Error("custom program error: 0x1771")), "tx-failed");
  assert.equal(classifyTxError(new CoreError("upstream_timeout", "Solana devnet did not answer.")), "tx-failed");
  assert.equal(classifyTxError(null), "tx-failed");
});

/* Error shapes ---------------------------------------------------------------- */

test("errors: fail() returns exactly { error, hint }", () => {
  const e = fail("invalid_input", "Check lat.");
  assert.deepEqual(e, { error: "invalid_input", hint: "Check lat." });
  assert.deepEqual(Object.keys(e).sort(), ["error", "hint"]);
});

test("errors: every code has an HTTP status", () => {
  for (const code of ERROR_CODES) assert.ok(statusFor(code) >= 400);
  assert.equal(statusFor("invalid_input"), 400);
  assert.equal(statusFor("not_configured"), 503);
});

test("errors: toApiError keeps CoreError hints and hides unknown messages", () => {
  assert.deepEqual(toApiError(new CoreError("upstream_timeout", "Open-Meteo did not answer.")), { error: "upstream_timeout", hint: "Open-Meteo did not answer." });
  const hidden = toApiError(new Error("RPC 0x1771 secret detail"), "Generic.");
  assert.deepEqual(hidden, { error: "upstream_error", hint: "Generic." });
});

/* Helius priority fee (lib/helius.ts) ----------------------------------------- */

test("helius: parsePriorityFee reads the estimate and rounds up", () => {
  assert.equal(parsePriorityFee({ jsonrpc: "2.0", id: "1", result: { priorityFeeEstimate: 4199.2 } }), 4200);
  assert.equal(parsePriorityFee({ result: { priorityFeeEstimate: 0 } }), 0);
});

test("helius: parsePriorityFee turns RPC errors and bad shapes into typed errors without the URL", () => {
  assert.throws(() => parsePriorityFee({ error: { code: -32601, message: "Method not found" } }), (e: unknown) => e instanceof CoreError && e.code === "upstream_error" && !/http/i.test(e.hint));
  assert.throws(() => parsePriorityFee({ result: { priorityFeeEstimate: "fast" } }), (e: unknown) => e instanceof CoreError && e.code === "parse_failure");
  assert.throws(() => parsePriorityFee({}), (e: unknown) => e instanceof CoreError && e.code === "parse_failure");
});

test("helius: the result line names the fee with Helius and the fallback without it", () => {
  assert.equal(priorityFeeLine(4200, "Helius devnet"), "Priority fee 4,200 microlamports (Helius)");
  assert.equal(priorityFeeLine(null, "Helius devnet"), "Public devnet RPC, no priority fee estimate");
  assert.equal(priorityFeeLine(4200, "public devnet"), "Public devnet RPC, no priority fee estimate");
});

test("helius: feeFromQuery accepts digits only and only with the helius label", () => {
  assert.deepEqual(feeFromQuery("4200", "helius"), { fee: 4200, rpc: "Helius devnet" });
  assert.deepEqual(feeFromQuery("4200", "public"), { fee: null, rpc: "public devnet" });
  assert.deepEqual(feeFromQuery("-1", "helius"), { fee: null, rpc: "Helius devnet" });
  assert.deepEqual(feeFromQuery("", ""), { fee: null, rpc: null });
});

test("helius: the cache key ignores account order", () => {
  assert.equal(priorityFeeCacheKey(["b", "a"]), priorityFeeCacheKey(["a", "b"]));
});

// Skipped when the shell running the tests has HELIUS_RPC_URL set, because then the call would go to the network.
test("helius: without HELIUS_RPC_URL the estimate is null and no request is made", { skip: Boolean(process.env.HELIUS_RPC_URL?.trim()) }, async () => {
  assert.equal(await getPriorityFeeEstimate(["program", "market"]), null);
});

test("schemas: BuyResultSchema accepts the real and the fake buy result shapes", () => {
  const real = { simulated: false, source: "devnet", signature: "5x", explorerUrl: "https://explorer.solana.com/tx/5x", note: "Bought.", priorityFeeMicroLamports: 4200, rpc: "Helius devnet" };
  assert.equal(BuyResultSchema.safeParse(real).success, true);
  assert.equal(BuyResultSchema.safeParse({ ...real, priorityFeeMicroLamports: null, rpc: "public devnet" }).success, true);
  assert.equal(BuyResultSchema.safeParse({ simulated: true, source: "sample", signature: null, explorerUrl: null, note: "Simulated." }).success, true);
  assert.equal(BuyResultSchema.safeParse({ ...real, rpc: "mainnet" }).success, false);
  assert.equal(BuyResultSchema.safeParse({ ...real, priorityFeeMicroLamports: -5 }).success, false);
});

/* Model against market board (DEMO.md step 8) --------------------------------- */

const boardMarket: RainMarket = {
  id: "t",
  event: "Test",
  organizer: "Org",
  venue: "Terrace",
  city: "Göreme",
  country: "Türkiye",
  lat: 38.64,
  lon: 34.83,
  date: "2026-12-13",
  thresholdMm: 5,
  members: 51,
  membersAbove: 19,
  modelNow: 0.37,
  marketPrice: 0.3,
  liquidityL0: 160,
  volumeUsdc: 0,
  trades: 0,
  organizerLossUsdc: 400,
  status: "open",
  openedAt: "2026-12-01T00:00:00Z",
};

test("board: gapBadge flags gaps of GAP_ALERT or more in both directions", () => {
  assert.equal(gapBadge(GAP_ALERT), "Model says wetter");
  assert.equal(gapBadge(-0.25), "Model says drier");
  assert.equal(gapBadge(0.05), null);
  assert.equal(gapBadge(Number.NaN), null);
});

test("board: a fresh recount replaces the seed modelNow and sets the badge", () => {
  const r = boardRow(boardMarket, { share: 30 / 51, above: 30, members: 51 });
  assert.equal(r.forecast, "ensemble");
  near(r.modelNow, 30 / 51);
  assert.equal(r.above, 30);
  assert.equal(r.badge, "Model says wetter");
});

test("board: a failed recount keeps the seed forecast and labels it", () => {
  const r = boardRow(boardMarket, null);
  assert.equal(r.forecast, "seed");
  assert.equal(r.modelNow, 0.37);
  near(r.gap, 0.07);
  assert.equal(r.badge, null);
  assert.equal(r.onDevnet, false);
});

test("flow: board is a hedge route but not a flow step", () => {
  assert.equal(isHedgeRoute("board"), true);
  assert.equal(isStep("board"), false);
  assert.equal(isHedgeRoute("cover"), true);
  assert.equal(isHedgeRoute("nope"), false);
});
