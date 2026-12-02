// Edge validation for the API routes. Exported so tests/core.test.ts can check them.
import { z } from "zod";
import { BUY_USDC_MAX, LOSS_USDC_MAX } from "@/lib/config";

function isRealDay(d: string): boolean {
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD")
  .refine(isRealDay, "date must be a real calendar day");

/** One key per client attempt; a retry of the same attempt sends the same key (lib/idempotency.ts). */
export const IdempotencyKeySchema = z.string().min(8).max(64).regex(/^[A-Za-z0-9_-]+$/, "idempotencyKey must be 8 to 64 letters, digits, _ or -");

export const OpenMarketSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  date: isoDate,
  thresholdMm: z.number().gt(0).max(500),
  lossUsdc: z.number().gt(0).max(LOSS_USDC_MAX),
  placeName: z.string().trim().min(1).max(120),
  idempotencyKey: IdempotencyKeySchema,
});

export const BuySchema = z.object({
  usdcIn: z.number().gt(0).max(BUY_USDC_MAX),
  idempotencyKey: IdempotencyKeySchema,
});

export const ClaimSchema = z.object({
  idempotencyKey: IdempotencyKeySchema,
});

/**
 * The buy result an adapter hands to POST /api/markets/[id]/buy, checked before it
 * leaves the server. priorityFeeMicroLamports and rpc come from lib/helius.ts.
 */
export const BuyResultSchema = z.object({
  simulated: z.boolean(),
  source: z.enum(["sample", "devnet"]),
  signature: z.string().nullable(),
  explorerUrl: z.string().nullable(),
  note: z.string(),
  priorityFeeMicroLamports: z.number().int().nonnegative().nullable().optional(),
  rpc: z.enum(["Helius devnet", "public devnet"]).optional(),
});

/** "draft", a seed slug or a base58 market address. */
export const MarketIdSchema = z.string().regex(/^[A-Za-z0-9-]{1,64}$/, "market id must be a slug or a base58 address");

export type OpenMarketBody = z.infer<typeof OpenMarketSchema>;
export type BuyBody = z.infer<typeof BuySchema>;
export type ClaimBody = z.infer<typeof ClaimSchema>;
export type BuyResultBody = z.infer<typeof BuyResultSchema>;

/** One plain line naming the first bad field, safe to show to a visitor. */
export function issueHint(error: z.ZodError): string {
  const first = error.issues[0];
  if (!first) return "The request body is not valid.";
  const field = first.path.length > 0 ? first.path.map(String).join(".") : "body";
  return `Check ${field}: ${first.message}.`;
}
