// The real pm-AMM adapter: market open and YES buy on Solana devnet, signed by a
// server-held demo signer (no visitor wallet in Phase 2). Server only. The only
// importer is lib/adapter-select.ts; no page or component may import this file.
//
// What is real here: openMarket, buy, and claim for a resolved on-chain market
// address (claim falls back to the labelled fixture path for seed ids, unresolved
// markets or a failed call). listMarkets and getMarket return the seed markets plus
// the markets this process opened (no account decoding yet).
//
// SDK SHAPE. `@pm-amm/sdk` and `@anchor-lang/core` are loaded with a dynamic
// import and read through the narrow interfaces below, because their exact types
// could not be checked when this file was written (no shell, no install). Every
// assumption about the kit API lives in this block and in sdkCall(); reconcile it
// with the installed package types first if a devnet call fails.
//   PmAmmClient.fromProvider(provider, programId: PublicKey, usdcMint: PublicKey)
//   client.send.createMarket(args) -> { signature, market } (or a bare signature string)
//   client.send.swap(args)         -> { signature } (or a bare signature string)
//   client.fetchMarket(market)     -> { yesMint, noMint, resolved | status | outcome } (optional)
//   client.send.claimWinnings({ market }) -> { signature } (or a bare signature string), unverified
//   client.send.swap(args) also receives `preInstructions` (Anchor methods-builder name)
//   and `computeUnitPriceMicroLamports`, unverified; an SDK that ignores them sends the
//   swap unchanged.
//
// HELIUS (DEMO.md step 5). Before the buy, getPriorityFeeEstimate (lib/helius.ts) asks
// Helius for a compute unit price over [pm-AMM program, market]. When it returns, a
// ComputeBudgetProgram.setComputeUnitPrice instruction is prepended to the token
// account transaction this file builds itself, and handed to the swap as above.
// Without HELIUS_RPC_URL, or when the call fails, both go out unchanged.
import {
  ComputeBudgetProgram,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  Transaction,
  type Connection,
  type VersionedTransaction,
} from "@solana/web3.js";
import { createAssociatedTokenAccountIdempotentInstruction, getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { fakeAdapter, type MarketAdapter } from "@/lib/adapter";
import {
  BUY_USDC_MAX,
  DEMO_SIGNER_SECRET_KEY,
  FAUCET_URL,
  MARKET_LIQUIDITY_USDC,
  MARKET_LOG_PREFIX,
  MIN_SIGNER_USDC,
  MUSDC_DECIMALS,
  MUSDC_MINT,
  PMAMM_PROGRAM_ID,
} from "@/lib/config";
import { getMarket as seedMarket, markets as seedMarkets } from "@/lib/data";
import { CoreError } from "@/lib/errors";
import { getPriorityFeeEstimate, rpcInUse } from "@/lib/helius";
import { toRawUsdc } from "@/lib/market-math";
import { fetchJson } from "@/lib/net";
import { costToMovePrice, daysUntil, effectiveLiquidity } from "@/lib/pmamm";
import { explorerTxUrl, explorerUrl, getConnection } from "@/lib/solana";
import type { AdapterResult, BuyResult, OpenMarketInput, OpenMarketResult, RainMarket, SeedMode } from "@/lib/types";

const log = (step: string, fields: Record<string, string | number> = {}) => {
  const rest = Object.entries(fields)
    .map(([k, v]) => `${k}=${v}`)
    .join(" ");
  console.info(`${MARKET_LOG_PREFIX} ${step}${rest ? ` ${rest}` : ""}`);
};

/* ------------------------------------------------------------------------- */
/* Narrow views of the SDK and Anchor modules.                                 */
/* ------------------------------------------------------------------------- */

type AsyncFn = (...args: unknown[]) => Promise<unknown>;

interface PmAmmClientLike {
  send?: Record<string, AsyncFn | undefined>;
  fetchMarket?: AsyncFn;
}

interface SdkModuleLike {
  PmAmmClient?: { fromProvider?: (provider: unknown, programId: PublicKey, mint: PublicKey) => PmAmmClientLike | Promise<PmAmmClientLike> };
  default?: SdkModuleLike;
}

interface AnchorModuleLike {
  AnchorProvider?: new (connection: Connection, wallet: WalletLike, opts: Record<string, unknown>) => unknown;
  BN?: new (value: string) => unknown;
  default?: AnchorModuleLike;
}

interface WalletLike {
  publicKey: PublicKey;
  payer: Keypair;
  signTransaction<T extends Transaction | VersionedTransaction>(tx: T): Promise<T>;
  signAllTransactions<T extends Transaction | VersionedTransaction>(txs: T[]): Promise<T[]>;
}

interface Ctx {
  connection: Connection;
  signer: Keypair;
  client: PmAmmClientLike;
  bn: (raw: bigint) => unknown;
}

function keypairWallet(kp: Keypair): WalletLike {
  // Duck typing instead of instanceof: two web3.js copies would break instanceof checks.
  const sign = <T extends Transaction | VersionedTransaction>(tx: T): T => {
    if ("version" in tx) (tx as VersionedTransaction).sign([kp]);
    else (tx as Transaction).partialSign(kp);
    return tx;
  };
  return {
    publicKey: kp.publicKey,
    payer: kp,
    signTransaction: async <T extends Transaction | VersionedTransaction>(tx: T): Promise<T> => sign(tx),
    signAllTransactions: async <T extends Transaction | VersionedTransaction>(txs: T[]): Promise<T[]> => txs.map((t) => sign(t)),
  };
}

/** Parses DEMO_SIGNER_SECRET_KEY. The key itself never reaches a log line or an error hint. */
export function demoSigner(): Keypair {
  if (!DEMO_SIGNER_SECRET_KEY) throw new CoreError("not_configured", "The devnet demo signer is not configured on this deployment.");
  let bytes: unknown;
  try {
    bytes = JSON.parse(DEMO_SIGNER_SECRET_KEY);
  } catch {
    throw new CoreError("not_configured", "DEMO_SIGNER_SECRET_KEY must be a JSON array of 64 numbers.");
  }
  if (!Array.isArray(bytes) || bytes.length !== 64 || !bytes.every((b) => Number.isInteger(b) && b >= 0 && b <= 255)) {
    throw new CoreError("not_configured", "DEMO_SIGNER_SECRET_KEY must be a JSON array of 64 numbers.");
  }
  return Keypair.fromSecretKey(Uint8Array.from(bytes as number[]));
}

let ctxPromise: Promise<Ctx> | null = null;

async function loadCtx(): Promise<Ctx> {
  const started = Date.now();
  const signer = demoSigner();
  const connection = getConnection();
  let sdk: SdkModuleLike;
  let anchor: AnchorModuleLike;
  try {
    sdk = (await import("@pm-amm/sdk")) as unknown as SdkModuleLike;
    anchor = (await import("@anchor-lang/core")) as unknown as AnchorModuleLike;
  } catch {
    throw new CoreError("not_configured", "The pm-AMM SDK could not be loaded on the server.");
  }
  const Client = sdk.PmAmmClient ?? sdk.default?.PmAmmClient;
  const Provider = anchor.AnchorProvider ?? anchor.default?.AnchorProvider;
  const BN = anchor.BN ?? anchor.default?.BN;
  if (!Client?.fromProvider || !Provider) {
    throw new CoreError("not_configured", "The installed pm-AMM SDK does not expose PmAmmClient.fromProvider.");
  }
  const provider = new Provider(connection, keypairWallet(signer), { commitment: "confirmed", preflightCommitment: "confirmed" });
  const client = await Client.fromProvider(provider, new PublicKey(PMAMM_PROGRAM_ID), new PublicKey(MUSDC_MINT));
  const bn = (raw: bigint): unknown => (BN ? new BN(raw.toString()) : raw);
  log("signer_ready", { ms: Date.now() - started });
  return { connection, signer, client, bn };
}

function ctx(): Promise<Ctx> {
  if (!ctxPromise) {
    ctxPromise = loadCtx().catch((e: unknown) => {
      ctxPromise = null;
      throw e;
    });
  }
  return ctxPromise;
}

/** Calls client.send[name]. Provider text never leaves this function; the hint is ours. */
async function sdkCall(c: Ctx, name: string, args: Record<string, unknown>, hint: string): Promise<unknown> {
  const fn = c.client.send?.[name];
  if (typeof fn !== "function") throw new CoreError("not_configured", `The installed pm-AMM SDK has no send.${name}.`);
  try {
    return await fn.call(c.client.send, args);
  } catch (e) {
    log(`${name}_failed`, { code: programErrorCode(e) ?? "unknown" });
    throw new CoreError("upstream_error", hint);
  }
}

/** Pulls a numeric Anchor or SPL error code (3012, 6007, ...) out of a thrown value, for logs only. */
function programErrorCode(e: unknown): number | null {
  const text = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  const m = /custom program error: 0x([0-9a-f]+)/i.exec(text) ?? /Error Number: (\d+)/.exec(text);
  if (!m) return null;
  return m[0].includes("0x") ? parseInt(m[1], 16) : Number(m[1]);
}

const toKey = (v: unknown): PublicKey | null => {
  if (!v) return null;
  if (typeof v === "string") {
    try {
      return new PublicKey(v);
    } catch {
      return null;
    }
  }
  if (typeof v === "object" && typeof (v as { toBase58?: unknown }).toBase58 === "function") {
    return new PublicKey((v as { toBase58(): string }).toBase58());
  }
  return null;
};

function signatureOf(res: unknown): string | null {
  if (typeof res === "string") return res;
  if (res && typeof res === "object") {
    const r = res as Record<string, unknown>;
    for (const k of ["signature", "sig", "tx", "txSig"]) if (typeof r[k] === "string") return r[k] as string;
  }
  return null;
}

function marketOf(res: unknown): PublicKey | null {
  if (!res || typeof res !== "object") return null;
  const r = res as Record<string, unknown>;
  return toKey(r.market) ?? toKey(r.marketAddress) ?? toKey(r.marketPda) ?? toKey(r.address);
}

/* ------------------------------------------------------------------------- */
/* Funding and token accounts.                                                */
/* ------------------------------------------------------------------------- */

async function usdcBalance(c: Ctx): Promise<number> {
  const ata = getAssociatedTokenAddressSync(new PublicKey(MUSDC_MINT), c.signer.publicKey);
  try {
    const acc = await getAccount(c.connection, ata);
    return Number(acc.amount) / 10 ** MUSDC_DECIMALS;
  } catch {
    return 0;
  }
}

/** Needs devnet SOL (funded by a human) and mUSDC (pm-AMM faucet, requested here when low). */
async function ensureFunds(c: Ctx, needUsdc: number): Promise<void> {
  const lamports = await c.connection.getBalance(c.signer.publicKey);
  if (lamports < 0.02 * LAMPORTS_PER_SOL) {
    throw new CoreError("not_configured", "The devnet demo signer has less than 0.02 SOL for fees. Fund it from faucet.solana.com.");
  }
  const have = await usdcBalance(c);
  if (have >= Math.max(needUsdc, MIN_SIGNER_USDC)) return;
  const started = Date.now();
  await fetchJson(
    FAUCET_URL,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: c.signer.publicKey.toBase58() }) },
    "pm-AMM faucet"
  );
  log("faucet", { ms: Date.now() - started });
  const after = await usdcBalance(c);
  if (after < needUsdc) throw new CoreError("not_configured", `The demo signer holds ${after.toFixed(2)} mUSDC, less than the ${needUsdc.toFixed(2)} this action needs.`);
}

/** Outcome mints from the create result or the market account, when the SDK exposes them. */
async function outcomeMints(c: Ctx, market: PublicKey, created: unknown): Promise<[PublicKey, PublicKey] | null> {
  const pick = (o: unknown): [PublicKey, PublicKey] | null => {
    if (!o || typeof o !== "object") return null;
    const r = o as Record<string, unknown>;
    const yes = toKey(r.yesMint);
    const no = toKey(r.noMint);
    return yes && no ? [yes, no] : null;
  };
  const fromCreate = pick(created);
  if (fromCreate) return fromCreate;
  if (typeof c.client.fetchMarket !== "function") return null;
  try {
    return pick(await c.client.fetchMarket.call(c.client, market));
  } catch {
    return null;
  }
}

/** Creates the signer's YES and NO token accounts before any swap (avoids errors 3012 and 6007). Idempotent. */
async function ensureOutcomeAccounts(c: Ctx, market: PublicKey, created: unknown = null, priorityFee: number | null = null): Promise<void> {
  const mints = await outcomeMints(c, market, created);
  if (!mints) {
    log("token_accounts_skipped", { market: market.toBase58() });
    return;
  }
  const owner = c.signer.publicKey;
  const tx = new Transaction();
  // Helius estimate first, so the validator sees the compute unit price before the work.
  const price = priorityFeeInstruction(priorityFee);
  if (price) tx.add(price);
  for (const mint of mints) {
    tx.add(createAssociatedTokenAccountIdempotentInstruction(owner, getAssociatedTokenAddressSync(mint, owner), owner, mint));
  }
  const started = Date.now();
  try {
    const { blockhash, lastValidBlockHeight } = await c.connection.getLatestBlockhash("confirmed");
    tx.recentBlockhash = blockhash;
    tx.feePayer = owner;
    tx.sign(c.signer);
    const sig = await c.connection.sendRawTransaction(tx.serialize());
    await c.connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
  } catch (e) {
    log("token_accounts_failed", { code: programErrorCode(e) ?? "unknown" });
    throw new CoreError("upstream_error", "Creating the YES and NO token accounts on devnet failed.");
  }
  log("token_accounts", { market: market.toBase58(), ms: Date.now() - started });
}

/** A compute unit price instruction for a Helius estimate, or null when there is none. */
function priorityFeeInstruction(microLamports: number | null) {
  if (microLamports === null || !Number.isFinite(microLamports) || microLamports <= 0) return null;
  return ComputeBudgetProgram.setComputeUnitPrice({ microLamports: Math.ceil(microLamports) });
}

async function swap(c: Ctx, market: PublicKey, side: "yes" | "no", usdcIn: number, priorityFee: number | null = null): Promise<string | null> {
  const raw = toRawUsdc(usdcIn, MUSDC_DECIMALS);
  if (raw <= BigInt(0)) return null;
  const price = priorityFeeInstruction(priorityFee);
  const args: Record<string, unknown> = {
    market,
    side,
    direction: side === "yes" ? "usdcToYes" : "usdcToNo",
    amountIn: c.bn(raw),
    minAmountOut: c.bn(BigInt(0)),
  };
  if (price) {
    args.preInstructions = [price];
    args.computeUnitPriceMicroLamports = Math.ceil(priorityFee as number);
  }
  const res = await sdkCall(c, "swap", args, "The pm-AMM swap on devnet failed.");
  return signatureOf(res);
}

/* ------------------------------------------------------------------------- */
/* Markets this process opened (module scope, no filesystem writes).          */
/* ------------------------------------------------------------------------- */

const opened = new Map<string, RainMarket>();

function marketRecord(input: OpenMarketInput, address: string): RainMarket {
  const parts = input.placeName.split(",").map((p) => p.trim()).filter(Boolean);
  return {
    id: address,
    event: `Rain hedge for ${parts[0] ?? input.placeName}`,
    organizer: "Devnet demo signer",
    venue: input.placeName,
    city: parts[0] ?? input.placeName,
    country: parts.length > 1 ? parts[parts.length - 1] : "",
    lat: input.lat,
    lon: input.lon,
    date: input.date,
    thresholdMm: input.thresholdMm,
    members: input.seed.members,
    membersAbove: input.seed.above,
    modelNow: input.seed.share,
    marketPrice: input.seed.seedPrice,
    liquidityL0: input.L0,
    volumeUsdc: 0,
    trades: 0,
    organizerLossUsdc: input.lossUsdc,
    status: "open",
    openedAt: new Date().toISOString(),
    marketAddress: address,
  };
}

function question(input: OpenMarketInput): string {
  return `More than ${input.thresholdMm} mm of rain at ${input.lat.toFixed(2)},${input.lon.toFixed(2)} on ${input.date}?`.slice(0, 120);
}

/** Expiry: the end of the event day, UTC seconds. */
export function expiryTs(date: string): number {
  return Math.floor(Date.parse(`${date}T23:59:59Z`) / 1000);
}

/* ------------------------------------------------------------------------- */
/* The adapter.                                                               */
/* ------------------------------------------------------------------------- */

export const realAdapter: MarketAdapter = {
  mode: "real",

  async listMarkets() {
    // Seed first so the first five venue shortcuts stay stable.
    return [...seedMarkets, ...opened.values()];
  },

  async getMarket(id) {
    return opened.get(id) ?? seedMarket(id) ?? null;
  },

  async openMarket(input): Promise<OpenMarketResult> {
    const started = Date.now();
    log("open_start", { members: input.seed.members, above: input.seed.above });
    const c = await ctx();
    // Liquidity plus the largest buy that can follow (a pull swap or the YES cover).
    await ensureFunds(c, MARKET_LIQUIDITY_USDC + Math.min(input.lossUsdc, BUY_USDC_MAX));

    const base = {
      question: question(input),
      expiry: c.bn(BigInt(expiryTs(input.date))),
      expiryTs: expiryTs(input.date),
      liquidity: c.bn(toRawUsdc(MARKET_LIQUIDITY_USDC, MUSDC_DECIMALS)),
    };

    let seedMode: SeedMode = "custom";
    let created: unknown;
    let pullSig: string | null = null;
    try {
      created = await sdkCall(c, "createMarket", { ...base, seedPrice: input.seed.seedPrice, initialPrice: input.seed.seedPrice }, "Opening the custom seed market failed.");
    } catch (e) {
      if (e instanceof CoreError && e.code === "not_configured") throw e;
      // Fallback: a standard binary market at 50%, pulled to the forecast by the first swap.
      seedMode = "swap-pulled";
      log("open_fallback", { mode: seedMode });
      created = await sdkCall(c, "createMarket", base, "Opening the pm-AMM market on devnet failed.");
    }

    const market = marketOf(created);
    const signature = signatureOf(created);
    if (!market) throw new CoreError("parse_failure", "The pm-AMM SDK did not return a market address.");
    await ensureOutcomeAccounts(c, market, created);

    if (seedMode === "swap-pulled") {
      const L = effectiveLiquidity(input.L0, daysUntil(input.date));
      const pull = costToMovePrice(0.5, input.seed.seedPrice, L);
      pullSig = await swap(c, market, pull.side, pull.usdcIn);
      log("price_pull", { side: pull.side, usdc: pull.usdcIn.toFixed(2) });
    }

    const address = market.toBase58();
    opened.set(address, marketRecord(input, address));
    log("open_done", { market: address, mode: seedMode, ms: Date.now() - started });

    const pct = `${Math.round(input.seed.seedPrice * 100)}%`;
    return {
      simulated: false,
      source: "devnet",
      signature,
      explorerUrl: signature ? explorerTxUrl(signature) : null,
      marketAddress: address,
      marketExplorerUrl: explorerUrl(address),
      seedMode,
      seed: input.seed,
      note:
        seedMode === "custom"
          ? `Opened on devnet as a custom seed market at ${pct} (${input.seed.above} of ${input.seed.members} runs), signed by the devnet demo signer.`
          : `Opened on devnet as a standard market and pulled to ${pct} by the first swap${pullSig ? "" : " (the pull swap returned no signature)"}, signed by the devnet demo signer.`,
    };
  },

  async buy(marketId, usdcIn): Promise<BuyResult> {
    const started = Date.now();
    const market = marketId ? toKey(marketId) : null;
    if (!market) throw new CoreError("invalid_input", "Buying on devnet needs a market address. Open the market first.");
    const c = await ctx();
    await ensureFunds(c, usdcIn);
    // Helius getPriorityFeeEstimate before sending (null without HELIUS_RPC_URL or on a failed call, cached 60 s).
    const priorityFee = await getPriorityFeeEstimate([PMAMM_PROGRAM_ID, market.toBase58()]);
    const rpc = rpcInUse();
    await ensureOutcomeAccounts(c, market, null, priorityFee);
    const signature = await swap(c, market, "yes", usdcIn, priorityFee);
    const rec = opened.get(market.toBase58());
    if (rec) opened.set(rec.id, { ...rec, volumeUsdc: rec.volumeUsdc + usdcIn, trades: rec.trades + 1 });
    log("buy_done", { market: market.toBase58(), fee: priorityFee ?? "none", ms: Date.now() - started });
    return {
      simulated: false,
      source: "devnet",
      signature,
      explorerUrl: signature ? explorerTxUrl(signature) : null,
      priorityFeeMicroLamports: priorityFee,
      rpc,
      note: `Bought ${usdcIn.toFixed(2)} USDC of YES on devnet through ${rpc}, signed by the devnet demo signer.`,
    };
  },

  async claim(marketId): Promise<AdapterResult> {
    // DEMO.md step 7. Real path: a base58 market address, resolved on chain, and an SDK
    // that exposes send.claimWinnings. Every other case takes the labelled fallback below.
    const fallback = async (code: string, why: string): Promise<AdapterResult> => {
      log("claim_fallback", { code });
      const r = await fakeAdapter.claim(marketId);
      return { ...r, note: `${why} ${r.note}` };
    };

    if (!marketId || seedMarket(marketId)) return fallback("seed", "Seed market, settlement is simulated.");
    const market = BASE58_ADDRESS.test(marketId) ? toKey(marketId) : null;
    if (!market) return fallback("not_address", "Not a market address, so settlement is simulated.");

    const started = Date.now();
    const c = await ctx(); // not_configured propagates: the deployment has no usable signer.
    if (typeof c.client.send?.claimWinnings !== "function") {
      return fallback("sdk_no_claim", "The installed pm-AMM SDK has no claimWinnings, so this claim is simulated.");
    }
    if ((await resolvedOnChain(c, market)) === false) {
      return fallback("not_resolved", "This market is not resolved on chain yet, so this claim is simulated.");
    }

    const balanceBefore = await usdcBalance(c);
    let res: unknown;
    try {
      res = await sdkCall(c, "claimWinnings", { market }, "Claiming on devnet failed.");
    } catch (e) {
      if (e instanceof CoreError && e.code === "not_configured") throw e;
      return fallback("claim_failed", "The on-chain claim did not go through, so this claim is simulated.");
    }
    const balanceAfter = await usdcBalance(c);
    const signature = signatureOf(res);
    log("claim_real", { market: market.toBase58(), ms: Date.now() - started });
    return {
      simulated: false,
      source: "devnet",
      signature,
      explorerUrl: signature ? explorerTxUrl(signature) : null,
      balanceBefore,
      balanceAfter,
      note: `Claimed on devnet, signed by the devnet demo signer. Balance ${balanceBefore.toFixed(2)} to ${balanceAfter.toFixed(2)} mUSDC.`,
    };
  },

  async signerAddress() {
    try {
      return demoSigner().publicKey.toBase58();
    } catch {
      return null;
    }
  },
};

const BASE58_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/**
 * true or false when the market account says so, null when it cannot tell (no
 * fetchMarket, or an unknown shape). Reads the assumed flags `resolved`, `isResolved`,
 * `outcome` and `status`; reconcile with the installed SDK types (see the header).
 */
async function resolvedOnChain(c: Ctx, market: PublicKey): Promise<boolean | null> {
  if (typeof c.client.fetchMarket !== "function") return null;
  let acc: unknown;
  try {
    acc = await c.client.fetchMarket.call(c.client, market);
  } catch {
    return null;
  }
  if (!acc || typeof acc !== "object") return null;
  const r = acc as Record<string, unknown>;
  if (typeof r.resolved === "boolean") return r.resolved;
  if (typeof r.isResolved === "boolean") return r.isResolved;
  const status = r.status;
  if (typeof status === "string") return /resolved|settled/i.test(status);
  if (status && typeof status === "object") return Object.keys(status).some((k) => /resolved|settled/i.test(k));
  if ("outcome" in r) return r.outcome !== null && r.outcome !== undefined;
  return null;
}
