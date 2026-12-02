// Core tests: pure functions only, no network and no chain.
// Run with `npm test` (tsx --test tests/*.test.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fail, statusFor, toApiError, CoreError, ERROR_CODES } from "@/lib/errors";
import { ensembleShare, SEED_PRICE_MAX, SEED_PRICE_MIN, seedPrice, toRawUsdc } from "@/lib/market-math";
import { costToCover, costToMovePrice, normCdf, normInv, poolAtPrice, quoteBuyYes } from "@/lib/pmamm";
import { BuySchema, MarketIdSchema, OpenMarketSchema } from "@/lib/schemas";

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

const goodOpen = { lat: 38.64, lon: 34.83, date: "2026-12-13", thresholdMm: 5, lossUsdc: 400, placeName: "Göreme, Nevşehir, Türkiye" };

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
    {},
  ]) {
    assert.equal(OpenMarketSchema.safeParse(bad).success, false, JSON.stringify(bad));
  }
});

test("schema: BuySchema needs a positive, capped usdcIn", () => {
  assert.equal(BuySchema.safeParse({ usdcIn: 152.4 }).success, true);
  assert.equal(BuySchema.safeParse({ usdcIn: 0 }).success, false);
  assert.equal(BuySchema.safeParse({ usdcIn: 1_000_000 }).success, false);
  assert.equal(BuySchema.safeParse({}).success, false);
});

test("schema: MarketIdSchema takes draft, slugs and base58, rejects paths", () => {
  assert.equal(MarketIdSchema.safeParse("draft").success, true);
  assert.equal(MarketIdSchema.safeParse("alsancak-harbour-fair").success, true);
  assert.equal(MarketIdSchema.safeParse("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y").success, true);
  assert.equal(MarketIdSchema.safeParse("../etc").success, false);
  assert.equal(MarketIdSchema.safeParse("").success, false);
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
