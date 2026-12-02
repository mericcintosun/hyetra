import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Entrance } from "@/components/entrance";
import { GaugeFocus } from "@/components/rain-gauge-stage";
import { ClaimPanel, CopyValue, PriorityFeeLine, ShareResult } from "@/components/result-actions";
import { SceneSlot } from "@/components/scene-slot";
import { EmptyState } from "@/components/state-blocks";
import { adapterNote, getAdapter } from "@/lib/adapter";
import { PMAMM_PROGRAM_ID } from "@/lib/config";
import { feeFromQuery, priorityFeeLine, rpcInUse } from "@/lib/helius";
import { GAP_ALERT, modelGap } from "@/lib/data";
import { flowQuery, parseFlow } from "@/lib/flow";
import { costToCover, daysUntil, effectiveLiquidity } from "@/lib/pmamm";
import { explorerTxUrl, explorerUrl, rpcLabel } from "@/lib/explorer";
import type { MarketAccount } from "@/lib/solana";
import type { RainMarket, ResultSource } from "@/lib/types";
import { fetchObservedPrecip, type Observation } from "@/lib/weather";

type Params = Promise<{ id: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

const pct = (p: number) => `${Math.round(p * 100)}%`;
const usdc = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} USDC`;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const m = id === "draft" ? null : await getAdapter().getMarket(id);
  return { title: m ? `${m.city}, ${m.date}: rain market` : "Your rain hedge" };
}

/** The key facts as a plain definition list: label and value on one line, wide gaps, no tiles. */
function FactList({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="space-y-4 text-lg">
      {items.map((f) => (
        <div key={f.label} className="flex flex-col gap-1 sm:flex-row sm:gap-6">
          <dt className="text-base text-muted-foreground sm:w-48 sm:shrink-0">{f.label}</dt>
          <dd className="min-w-0 font-semibold">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Scene slot 4: shown on every result page, under the facts. */
function ResultScene() {
  return (
    <div className="mt-20">
      <SceneSlot n={4} alt="A calendar day with one square marked, a rain gauge filled past its line, and an arrow to a payout card" width={1200} height={500} />
    </div>
  );
}

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,90}$/;
const base58 = (v: string): string | null => (BASE58.test(v) ? v : null);

/** The plain-words source line, driven by the result's source and the adapter mode. */
function sourceLine(source: ResultSource, mode: "fake" | "real", note: string | null): string {
  if (source === "devnet" && mode === "real") return "Opened on Solana devnet through pm-AMM (demo signer), explorer link below.";
  const base = "Sample data: the live market needs a funded demo signer that is not configured.";
  return note ? `${base} ${note}` : base;
}

/** The pm-AMM program every market on this page runs on, from lib/config.ts, with copy and explorer link. */
function ProgramIdLine() {
  return <CopyValue label="pm-AMM program" value={PMAMM_PROGRAM_ID} href={explorerUrl(PMAMM_PROGRAM_ID)} />;
}

function BoardLink() {
  return (
    <Button asChild variant="outline">
      <Link href="/hedge/board">See every market on the board</Link>
    </Button>
  );
}

async function DraftResult({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const flow = parseFlow(sp);
  const p = Number(one(sp.p));
  const cost = Number(one(sp.cost));
  const yes = Number(one(sp.yes));
  const above = one(sp.above);
  const total = one(sp.total);
  // The server's own count from the open (query `above` and `total`); the gauge shows it.
  const totalN = Number.isInteger(Number(total)) && Number(total) > 0 ? Number(total) : 51;
  const aboveN = above !== "" && Number.isInteger(Number(above)) ? Math.min(Math.max(Number(above), 0), totalN) : null;
  const mode = getAdapter().mode;
  const source: ResultSource = one(sp.src) === "devnet" ? "devnet" : "sample";
  const live = source === "devnet" && mode === "real";
  const market = base58(one(sp.market));
  const openSig = base58(one(sp.openSig));
  const buySig = base58(one(sp.buySig));
  const seedMode = one(sp.seedMode) === "swap-pulled" ? "swap-pulled" : one(sp.seedMode) === "custom" ? "custom" : null;
  // Helius line (lib/helius.ts): the priority fee the buy carried and the RPC it went through.
  const feeQuery = feeFromQuery(one(sp.fee), one(sp.rpc));
  const feeText = priorityFeeLine(feeQuery.fee, feeQuery.rpc ?? rpcInUse());
  if (!flow.venue || !Number.isFinite(p) || !Number.isFinite(cost)) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-24 sm:px-8">
        <EmptyState
          title="No hedge here yet."
          body="This link is missing its venue or price. Start the flow and the result will land here."
          href="/hedge/venue"
          cta="Price a hedge"
        />
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
      <Entrance className="max-w-4xl">
        <h1 className="text-4xl leading-tight sm:text-display">Your rain hedge for {flow.venue.split(",")[0]}.</h1>
        {live ? (
          <Badge className="mt-6">Devnet demo signer</Badge>
        ) : (
          <Badge variant="warn" className="mt-6">Sample data, no transaction sent</Badge>
        )}
        <p className="mt-4 max-w-[68ch] text-sm font-semibold">{sourceLine(source, mode, adapterNote())}</p>
        <p className="mt-6 max-w-[68ch] text-lg leading-relaxed">
          {above} of {total} ensemble runs put more than {flow.mm} mm on {flow.date}, so the market opens at {pct(p)}. You pay {usdc(cost)} for{" "}
          {yes.toFixed(1)} YES. If the observed total passes {flow.mm} mm, each YES redeems for 1 USDC and you get {usdc(yes)} back.
        </p>
      </Entrance>
      <div className="mt-12 flex flex-col gap-12 lg:flex-row lg:items-start">
        <div className="min-w-0 bg-surface p-6 sm:p-8 lg:w-1/2">
          <GaugeFocus above={aboveN} total={totalN} thresholdMm={flow.mm} defaultView="close" />
        </div>
        <div className="min-w-0 lg:w-1/2">
          <FactList
            items={[
              { label: "Opening price", value: pct(p) },
              { label: "You pay", value: usdc(cost) },
              { label: "Paid if it rains", value: usdc(yes) },
              { label: "Settles on", value: `${flow.date}, Open-Meteo daily total` },
            ]}
          />
        </div>
      </div>
      {live ? (
        <div className="mt-8 max-w-[68ch] space-y-2 text-sm">
          {market && <CopyValue label="Market" value={market} href={explorerUrl(market)} />}
          {openSig && <CopyValue label="Open transaction" value={openSig} href={explorerTxUrl(openSig)} />}
          {buySig && <CopyValue label="YES buy transaction" value={buySig} href={explorerTxUrl(buySig)} />}
          <PriorityFeeLine text={feeText} helius={feeQuery.fee !== null} />
          <ProgramIdLine />
          <p className="text-muted-foreground">
            {seedMode === "swap-pulled"
              ? "Opened as a standard pm-AMM market and pulled to the forecast price by its first swap."
              : "Opened as a custom seed pm-AMM market at the forecast price."}{" "}
            Signed by the devnet demo signer through {rpcLabel()}. Resolution reads seed data in this build; the claim is real only once a market is resolved on chain.
          </p>
        </div>
      ) : (
        <div className="mt-8 max-w-[68ch] space-y-3 text-sm">
          <p className="text-muted-foreground">
            The market open and the buy ran through the fake adapter, so there is no market address or signature to show. With a funded devnet demo signer this
            page lists the market address, both transaction signatures with explorer links, and the Helius priority fee the buy carried.
          </p>
          <ProgramIdLine />
        </div>
      )}
      <div className="mt-10 flex flex-wrap gap-4">
        <ShareResult title={`Rain hedge for ${flow.venue}`} />
        <Button asChild variant="ghost"><Link href={`/hedge/cover?${flowQuery(flow)}`}>Change the cover</Link></Button>
        <BoardLink />
      </div>
      <ResultScene />
    </div>
  );
}

async function MarketResult({ m }: { m: RainMarket }) {
  const settled = m.status !== "open";
  const days = daysUntil(m.date);
  const L = effectiveLiquidity(m.liquidityL0, days);
  const quote = !settled ? costToCover(Math.min(Math.max(m.marketPrice, 0.02), 0.98), L, m.organizerLossUsdc) : null;
  const gap = modelGap(m);

  let obs: Observation | null = null;
  if (settled) {
    try {
      obs = await fetchObservedPrecip(m.lat, m.lon, m.date);
    } catch (e) {
      // Technical detail to the server log; the page keeps the stored total and says so calmly.
      console.warn("[core] observation_read_failed", e instanceof Error ? e.message : "unknown");
      obs = null;
    }
  }
  // Chain reads load lib/solana.ts (web3.js, spl-token) lazily and only when there is
  // something to read, so a seed market page never depends on those packages loading.
  let account: MarketAccount | null = null;
  if (m.marketAddress) {
    try {
      const { readMarketAccount } = await import("@/lib/solana");
      account = await readMarketAccount(m.marketAddress);
    } catch (e) {
      console.warn("[core] market_account_read_failed", e instanceof Error ? e.message : "unknown");
      account = null;
    }
  }

  // Claim balance: in real mode the demo signer's mUSDC balance, read server side (null on
  // a missing account or a failed read). Fake mode, or a failed read, keeps the sample 112.40.
  const adapter = getAdapter();
  let liveBalance: number | null = null;
  if (m.status === "resolved-yes" && adapter.mode === "real") {
    try {
      const owner = await adapter.signerAddress();
      const { readUsdcBalance } = await import("@/lib/solana");
      liveBalance = owner ? await readUsdcBalance(owner) : null;
    } catch (e) {
      console.warn("[core] signer_balance_read_failed", e instanceof Error ? e.message : "unknown");
      liveBalance = null;
    }
  }
  const startBalance = liveBalance ?? 112.4;
  // The page header already says this market is a sample record; the label stays plain.
  const balanceLabel = liveBalance !== null ? "Devnet demo signer balance" : "Example organizer balance";

  const observed = obs?.mm ?? m.observedMm;
  return (
    <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
      <Entrance className="max-w-4xl">
        <h1 className="text-4xl leading-tight sm:text-display">{m.city}, {new Date(`${m.date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</h1>
        <Badge className="mt-6" variant={m.status === "open" ? "default" : m.status === "resolved-yes" ? "ink" : "secondary"}>
          {m.status === "open" ? "Open" : m.status === "resolved-yes" ? "Settled YES" : "Settled NO"}
        </Badge>
        <p className="mt-4 max-w-[68ch] text-sm font-semibold">
          {m.marketAddress
            ? sourceLine("devnet", getAdapter().mode, null)
            : "Sample market: its price, trades and settlement are an example record, not read from chain."}
        </p>
        <p className="mt-6 max-w-[68ch] text-lg leading-relaxed">
          {m.event} at {m.venue}, run by {m.organizer}. YES pays 1 USDC per token if more than {m.thresholdMm} mm falls on the grid cell that day. The market opened
          at {pct(m.membersAbove / m.members)} because {m.membersAbove} of {m.members} ensemble runs said so.
        </p>
      </Entrance>

      <div className="mt-12 flex flex-col gap-12 lg:flex-row lg:items-start">
        <div className="min-w-0 bg-surface p-6 sm:p-8 lg:w-1/2">
          <GaugeFocus above={m.membersAbove} total={m.members} thresholdMm={m.thresholdMm} defaultView="close" />
        </div>
        <div className="min-w-0 lg:w-1/2">
          <FactList
            items={[
              { label: "Model now", value: pct(m.modelNow) },
              { label: "Market price", value: pct(m.marketPrice) },
              { label: "Traded", value: `${usdc(m.volumeUsdc)} in ${m.trades} trades` },
              { label: "Liquidity", value: settled ? "Closed" : `L_eff ${L.toFixed(0)} (${days.toFixed(1)} days left)` },
            ]}
          />
        </div>
      </div>

      {!settled && quote && (
        <div className="mt-12 flex flex-col gap-6 lg:flex-row">
          <Card className="lg:w-1/2">
            <CardHeader><CardTitle className="text-2xl">Cover for the organizer</CardTitle></CardHeader>
            <CardContent className="leading-relaxed">
              Covering a {usdc(m.organizerLossUsdc)} loss costs {usdc(quote.usdcIn)} right now, an average fill of {pct(quote.avgPrice)}. The buy moves the price from{" "}
              {pct(quote.priceBefore)} to {pct(quote.priceAfter)}.
            </CardContent>
          </Card>
          <Card className="lg:w-1/2">
            <CardHeader><CardTitle className="text-2xl">For traders</CardTitle></CardHeader>
            <CardContent className="leading-relaxed">
              {Math.abs(gap) >= GAP_ALERT
                ? `The model says ${pct(m.modelNow)} and the market says ${pct(m.marketPrice)}. If you trust the forecast, ${gap > 0 ? "YES" : "NO"} is the cheap side.`
                : `Model and market agree within ${Math.round(GAP_ALERT * 100)} points. Selling NO here is a bet that the forecast is right.`}
            </CardContent>
          </Card>
        </div>
      )}

      {settled && (
        <div className="mt-12 flex flex-col gap-6 lg:flex-row">
          <div className="lg:w-1/2">
            <h2 className="text-2xl sm:text-3xl">Settlement proof</h2>
            <p className="mt-4 max-w-[60ch] leading-relaxed">
              Observed total: <strong className="font-display text-2xl">{observed} mm</strong> against a {m.thresholdMm} mm line.{" "}
              {obs ? "Read live from Open-Meteo just now." : "The total stored at settlement, because Open-Meteo did not answer this time."} The YES or NO
              outcome is a sample record until the resolver ships: it will read this exact URL and call resolveMarket with the authority key.
            </p>
            {obs && (
              <>
                <CopyValue className="mt-4" label="Open-Meteo URL" value={obs.url} href={obs.url} linkLabel="Open the response" />
                <div className="mt-4 overflow-x-auto">
                  <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all bg-surface p-4 font-sans text-xs leading-relaxed">{JSON.stringify(obs.raw, null, 2)}</pre>
                </div>
              </>
            )}
          </div>
          <div className="lg:w-1/2">
            {m.status === "resolved-yes" ? (
              <ClaimPanel marketId={m.id} payout={m.organizerLossUsdc} startBalance={startBalance} balanceLabel={balanceLabel} adapterMode={adapter.mode} />
            ) : (
              <Card>
                <CardHeader><CardTitle className="text-2xl">It stayed dry enough</CardTitle></CardHeader>
                <CardContent className="leading-relaxed">NO holders redeemed at 1 USDC. The organizer lost only the premium and kept the event on.</CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      <div className="mt-12 max-w-[68ch] space-y-2 text-sm text-muted-foreground">
        <p className="break-all">
          {account
            ? `On chain via ${rpcLabel()}: the account holds ${account.dataBytes} bytes, owned by ${account.owner}.`
            : m.marketAddress
              ? `Could not read this market account through ${rpcLabel()} just now.`
              : `A market opened on devnet gets an address, and its page reads the account through ${rpcLabel()}.`}
        </p>
        {m.marketAddress && <CopyValue label="Market" value={m.marketAddress} href={explorerUrl(m.marketAddress)} />}
        <ProgramIdLine />
      </div>

      <div className="mt-10 flex flex-wrap gap-4">
        <ShareResult title={`Hyetra rain market: ${m.city} on ${m.date}`} />
        <BoardLink />
      </div>
      <ResultScene />
    </div>
  );
}

export default async function ResultPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { id } = await params;
  if (id === "draft") return <DraftResult sp={await searchParams} />;
  const m = await getAdapter().getMarket(id);
  if (!m) notFound();
  return <MarketResult m={m} />;
}
