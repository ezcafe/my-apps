import { and, eq, gte, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { db, runInWorkspace, withBypassRls } from "@/db";
import { workspace } from "@/db/schema/workspace";
import {
  investmentFxQuote,
  investmentInstrument,
  investmentQuote,
  investmentQuoteDaily,
} from "@/db/schema/investment";
import {
  fetchYahooHistoricalCloses,
  fetchYahooQuotes,
  majorToMinor,
} from "@/lib/investment-yahoo";
import { yahooFxSymbol } from "@/lib/investment-fx";

const QUOTE_REFRESH_COOLDOWN_MS = 60_000;
const FX_CACHE_TTL_MS = 5 * 60_000;
const MAX_WORKSPACE_REFRESH_CACHE = 1_000;
const MAX_FX_CACHE = 500;

const workspaceRefreshAt = new Map<string, number>();
const fxCache = new Map<
  string,
  {
    expiresAt: number;
    value: {
      rate: number;
      sourceSymbol: string;
      inverted: boolean;
      asOf: string;
    } | null;
  }
>();

function setWorkspaceRefresh(workspaceId: string, timestamp: number) {
  if (workspaceRefreshAt.size >= MAX_WORKSPACE_REFRESH_CACHE) {
    const cutoff = Date.now() - QUOTE_REFRESH_COOLDOWN_MS * 5;
    for (const [k, v] of workspaceRefreshAt) {
      if (v < cutoff) workspaceRefreshAt.delete(k);
    }
    if (workspaceRefreshAt.size >= MAX_WORKSPACE_REFRESH_CACHE) {
      workspaceRefreshAt.clear();
    }
  }
  workspaceRefreshAt.set(workspaceId, timestamp);
}

function setFxCache(
  cacheKey: string,
  entry: {
    expiresAt: number;
    value: {
      rate: number;
      sourceSymbol: string;
      inverted: boolean;
      asOf: string;
    } | null;
  },
) {
  if (fxCache.size >= MAX_FX_CACHE) {
    const now = Date.now();
    for (const [k, v] of fxCache) {
      if (v.expiresAt <= now) fxCache.delete(k);
    }
    if (fxCache.size >= MAX_FX_CACHE) {
      fxCache.clear();
    }
  }
  fxCache.set(cacheKey, entry);
}

type QuoteInstrument = { id: string; currency: string; yahooSymbol: string | null };
type QuoteWrite = typeof investmentQuote.$inferInsert;

export async function refreshQuoteBatch(
  discover: () => Promise<QuoteInstrument[]>,
  persist: (rows: QuoteWrite[], instruments: QuoteInstrument[]) => Promise<number>,
  fetchQuotes = fetchYahooQuotes,
): Promise<number> {
  const instruments = await discover();
  const symbols = [...new Set(instruments.flatMap((instrument) =>
    instrument.yahooSymbol ? [instrument.yahooSymbol] : [],
  ))];
  const quotes = await fetchQuotes(symbols);
  const rows = instruments.flatMap((instrument) => {
    const quote = instrument.yahooSymbol && quotes.get(instrument.yahooSymbol);
    return quote ? [{
      instrumentId: instrument.id,
      priceMinor: majorToMinor(quote.priceMajor, instrument.currency),
      asOf: quote.asOf,
      source: "yahoo",
    }] : [];
  });
  return rows.length > 0 ? persist(rows, instruments) : 0;
}

async function persistLatestQuotes(
  rows: QuoteWrite[],
  instruments: QuoteInstrument[],
  leaseUntil?: Date,
): Promise<number> {
  const expected = new Map(instruments.map((instrument) => [instrument.id, instrument]));
  let updated = 0;
  for (let start = 0; start < rows.length; start += 200) {
    const batch = rows.slice(start, start + 200);
    const current = await db.select({
      id: investmentInstrument.id,
      currency: investmentInstrument.currency,
      yahooSymbol: investmentInstrument.yahooSymbol,
    })
      .from(investmentInstrument)
      .where(and(
        inArray(investmentInstrument.id, batch.map((row) => row.instrumentId)),
        eq(investmentInstrument.archived, 0),
        leaseUntil ? eq(investmentInstrument.quoteRefreshAfter, leaseUntil) : undefined,
      ))
      .orderBy(investmentInstrument.id)
      .for("share");
    const valid = new Set(current.filter((instrument) => {
      const previous = expected.get(instrument.id);
      return previous?.currency === instrument.currency &&
        previous.yahooSymbol === instrument.yahooSymbol;
    }).map((instrument) => instrument.id));
    const writable = batch.filter((row) => valid.has(row.instrumentId));
    if (writable.length === 0) continue;

    const written = await db
      .insert(investmentQuote)
      .values(writable)
      .onConflictDoUpdate({
        target: investmentQuote.instrumentId,
        set: {
          priceMinor: sql`excluded.price_minor`,
          asOf: sql`excluded.as_of`,
          source: sql`excluded.source`,
        },
        setWhere: sql`excluded.as_of >= ${investmentQuote.asOf}`,
      })
      .returning({ instrumentId: investmentQuote.instrumentId });
    updated += written.length;
  }
  return updated;
}

export async function refreshQuotesForWorkspace(workspaceId: string) {
  const last = workspaceRefreshAt.get(workspaceId) ?? 0;
  if (Date.now() - last < QUOTE_REFRESH_COOLDOWN_MS) {
    return { updated: 0, skipped: true as const };
  }
  setWorkspaceRefresh(workspaceId, Date.now());

  const updated = await refreshQuoteBatch(
    () => runInWorkspace(workspaceId, () =>
      db.select({
        id: investmentInstrument.id,
        currency: investmentInstrument.currency,
        yahooSymbol: investmentInstrument.yahooSymbol,
      })
        .from(investmentInstrument)
        .where(and(
          eq(investmentInstrument.workspaceId, workspaceId),
          eq(investmentInstrument.archived, 0),
          isNotNull(investmentInstrument.yahooSymbol),
        )),
    ),
    (rows, instruments) => runInWorkspace(workspaceId, () => persistLatestQuotes(rows, instruments)),
  );
  return { updated, skipped: false as const };
}

const CRON_BATCH_SIZE = 24;
const HISTORY_CONCURRENCY = 4;
const HISTORY_LOOKBACK_DAYS = 1_826;
const DAY_MS = 86_400_000;

async function claimQuoteRefreshBatch(now: Date, leaseUntil: Date) {
  return withBypassRls(async () => {
    const rows = await db
      .select({
        id: investmentInstrument.id,
        currency: investmentInstrument.currency,
        yahooSymbol: investmentInstrument.yahooSymbol,
        historyThrough: investmentInstrument.quoteHistoryThrough,
        workspaceCurrency: workspace.defaultCurrency,
      })
      .from(investmentInstrument)
      .innerJoin(workspace, eq(workspace.id, investmentInstrument.workspaceId))
      .where(and(
        eq(investmentInstrument.archived, 0),
        or(
          isNotNull(investmentInstrument.yahooSymbol),
          sql`upper(${investmentInstrument.currency}) <> upper(coalesce(${workspace.defaultCurrency}, 'USD'))`,
        ),
        or(isNull(investmentInstrument.quoteRefreshAfter), lte(investmentInstrument.quoteRefreshAfter, now)),
      ))
      .orderBy(sql`${investmentInstrument.quoteRefreshAfter} ASC NULLS FIRST`, investmentInstrument.id)
      .limit(CRON_BATCH_SIZE)
      .for("update", { of: investmentInstrument, skipLocked: true });
    if (rows.length > 0) {
      await db.update(investmentInstrument)
        .set({ quoteRefreshAfter: leaseUntil })
        .where(inArray(investmentInstrument.id, rows.map((row) => row.id)));
    }
    return rows;
  });
}

type ClaimedQuote = Awaited<ReturnType<typeof claimQuoteRefreshBatch>>[number];

async function persistHistory(
  instruments: ClaimedQuote[],
  history: Awaited<ReturnType<typeof fetchYahooHistoricalCloses>>,
  through: string,
  leaseUntil: Date,
  nextRefresh: Date,
) {
  for (const instrument of instruments) {
    await withBypassRls(async () => {
      const [claim] = await db.update(investmentInstrument)
        .set({
          quoteRefreshAfter: nextRefresh,
          ...(history.length > 0 ? { quoteHistoryThrough: through } : {}),
        })
        .where(and(
          eq(investmentInstrument.id, instrument.id),
          eq(investmentInstrument.archived, 0),
          eq(investmentInstrument.quoteRefreshAfter, leaseUntil),
        ))
        .returning({ id: investmentInstrument.id });
      if (!claim) return;

      const rows = history.map((row) => ({
        instrumentId: instrument.id,
        date: row.date,
        closePriceMinor: majorToMinor(row.closeMajor, instrument.currency),
      }));
      for (let start = 0; start < rows.length; start += 200) {
        await db.insert(investmentQuoteDaily)
          .values(rows.slice(start, start + 200))
          .onConflictDoUpdate({
            target: [investmentQuoteDaily.instrumentId, investmentQuoteDaily.date],
            set: { closePriceMinor: sql`excluded.close_price_minor` },
          });
      }
    });
  }
}

export async function refreshAllWorkspaceQuotesCron({
  fetchQuotes = fetchYahooQuotes,
  fetchHistory = fetchYahooHistoricalCloses,
}: {
  fetchQuotes?: typeof fetchYahooQuotes;
  fetchHistory?: typeof fetchYahooHistoricalCloses;
} = {}) {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + 15 * 60_000);
  const instruments = await claimQuoteRefreshBatch(now, leaseUntil);
  if (instruments.length === 0) return { updated: 0 };

  const fxPairs = new Map<string, { fromCurrency: string; toCurrency: string }>();
  for (const instrument of instruments) {
    const fromCurrency = instrument.currency.toUpperCase();
    const toCurrency = (instrument.workspaceCurrency ?? "USD").toUpperCase();
    if (fromCurrency !== toCurrency) {
      fxPairs.set(`${fromCurrency}:${toCurrency}`, { fromCurrency, toCurrency });
    }
  }

  const refreshedFx = new Set<string>();
  const updated = await refreshQuoteBatch(
    async () => instruments,
    (rows) => withBypassRls(() => persistLatestQuotes(rows, instruments, leaseUntil)),
    async (symbols) => {
      const currencySymbols = [...fxPairs.values()].flatMap(({ fromCurrency, toCurrency }) => [
        yahooFxSymbol(fromCurrency, toCurrency), yahooFxSymbol(toCurrency, fromCurrency),
      ]);
      const quotes = await fetchQuotes([...symbols, ...currencySymbols]);
      const fxRows = [...fxPairs.values()].flatMap((pair) => {
        const direct = quotes.get(yahooFxSymbol(pair.fromCurrency, pair.toCurrency));
        const inverse = quotes.get(yahooFxSymbol(pair.toCurrency, pair.fromCurrency));
        if (direct && Number.isFinite(direct.priceMajor) && direct.priceMajor > 0) {
          return [{ ...pair, rate: direct.priceMajor, asOf: direct.asOf }];
        }
        if (inverse && Number.isFinite(inverse.priceMajor) && inverse.priceMajor > 0) {
          const rate = 1 / inverse.priceMajor;
          if (Number.isFinite(rate)) return [{ ...pair, rate, asOf: inverse.asOf }];
        }
        return [];
      });
      if (fxRows.length > 0) {
        await withBypassRls(async () => {
          await db.insert(investmentFxQuote)
            .values(fxRows)
            .onConflictDoUpdate({
              target: [investmentFxQuote.fromCurrency, investmentFxQuote.toCurrency],
              set: { rate: sql`excluded.rate`, asOf: sql`excluded.as_of` },
              setWhere: sql`excluded.as_of >= ${investmentFxQuote.asOf}`,
            });
        });
      }
      for (const pair of fxRows) refreshedFx.add(`${pair.fromCurrency}:${pair.toCurrency}`);
      return quotes;
    },
  );

  for (const instrument of instruments) {
    if (instrument.yahooSymbol) continue;
    const pair = `${instrument.currency.toUpperCase()}:${(instrument.workspaceCurrency ?? "USD").toUpperCase()}`;
    const nextRefresh = new Date(now.getTime() + (refreshedFx.has(pair) ? DAY_MS : 60 * 60_000));
    await withBypassRls(async () => {
      await db.update(investmentInstrument)
        .set({ quoteRefreshAfter: nextRefresh })
        .where(and(
          eq(investmentInstrument.id, instrument.id),
          eq(investmentInstrument.quoteRefreshAfter, leaseUntil),
        ));
    });
  }

  const today = now.toISOString().slice(0, 10);
  const through = new Date(now.getTime() - DAY_MS).toISOString().slice(0, 10);
  const earliest = new Date(now.getTime() - HISTORY_LOOKBACK_DAYS * DAY_MS).toISOString().slice(0, 10);
  const groups = new Map<string, { symbol: string; from: string; instruments: ClaimedQuote[] }>();
  for (const instrument of instruments) {
    if (!instrument.yahooSymbol) continue;
    const from = instrument.historyThrough && instrument.historyThrough > earliest
      ? instrument.historyThrough
      : earliest;
    const key = JSON.stringify([instrument.yahooSymbol, from]);
    const group = groups.get(key) ?? { symbol: instrument.yahooSymbol, from, instruments: [] };
    group.instruments.push(instrument);
    groups.set(key, group);
  }

  const historyBatches = [...groups.values()];
  for (let start = 0; start < historyBatches.length; start += HISTORY_CONCURRENCY) {
    await Promise.all(historyBatches.slice(start, start + HISTORY_CONCURRENCY).map(async (group) => {
      const history = await fetchHistory(group.symbol, group.from, today);
      const nextRefresh = new Date(now.getTime() + (history.length > 0 ? DAY_MS : 60 * 60_000));
      await persistHistory(group.instruments, history, through, leaseUntil, nextRefresh);
    }));
  }
  return { updated };
}

export async function getStoredInvestmentFxRates(currencies: string[], workspaceCurrency: string) {
  const rates = new Map([[workspaceCurrency, 1]]);
  const otherCurrencies = currencies.filter((currency) => currency !== workspaceCurrency);
  if (otherCurrencies.length === 0) return rates;
  const rows = await db.select({
    currency: investmentFxQuote.fromCurrency,
    rate: investmentFxQuote.rate,
  })
    .from(investmentFxQuote)
    .where(and(
      eq(investmentFxQuote.toCurrency, workspaceCurrency),
      inArray(investmentFxQuote.fromCurrency, otherCurrencies),
    ));
  for (const row of rows) rates.set(row.currency, row.rate);
  return rates;
}

export async function getLatestQuotesForInstruments(instrumentIds: string[]) {
  if (instrumentIds.length === 0) return [];
  return db
    .select()
    .from(investmentQuote)
    .where(inArray(investmentQuote.instrumentId, instrumentIds));
}

export async function getDailyQuotesForRange(
  instrumentId: string,
  from: string,
  to: string,
) {
  return db
    .select()
    .from(investmentQuoteDaily)
    .where(
      and(
        eq(investmentQuoteDaily.instrumentId, instrumentId),
        gte(investmentQuoteDaily.date, from),
        lte(investmentQuoteDaily.date, to),
      ),
    )
    .orderBy(investmentQuoteDaily.date);
}

export async function fetchInvestmentFxRate(
  fromCurrency: string,
  toCurrency: string,
): Promise<{
  rate: number;
  sourceSymbol: string;
  inverted: boolean;
  asOf: string;
} | null> {
  const from = fromCurrency.trim().toUpperCase();
  const to = toCurrency.trim().toUpperCase();
  const cacheKey = `${from}:${to}`;
  const cached = fxCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  if (from === to) {
    const value = {
      rate: 1,
      sourceSymbol: `${from}${to}=X`,
      inverted: false,
      asOf: new Date().toISOString(),
    };
    setFxCache(cacheKey, { expiresAt: Date.now() + FX_CACHE_TTL_MS, value });
    return value;
  }
  const direct = yahooFxSymbol(from, to);
  const inverse = yahooFxSymbol(to, from);
  const quotes = await fetchYahooQuotes([direct, inverse]);
  let value: {
    rate: number;
    sourceSymbol: string;
    inverted: boolean;
    asOf: string;
  } | null = null;
  const d = quotes.get(direct);
  if (d && d.priceMajor > 0) {
    value = {
      rate: d.priceMajor,
      sourceSymbol: direct,
      inverted: false,
      asOf: d.asOf.toISOString(),
    };
  } else {
    const inv = quotes.get(inverse);
    if (inv && inv.priceMajor > 0) {
      value = {
        rate: 1 / inv.priceMajor,
        sourceSymbol: inverse,
        inverted: true,
        asOf: inv.asOf.toISOString(),
      };
    }
  }
  setFxCache(cacheKey, { expiresAt: Date.now() + FX_CACHE_TTL_MS, value });
  return value;
}
