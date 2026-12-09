"use client";

import { FINANCE_ENTRY_LAYOUT, FINANCE_ENTRY_MORE_PANEL, FinanceEntryPanelButton, FINANCE_ENTRY_PICKERS, FinanceEntryAmount, FinanceEntryNumber } from "@/components/finance-entry-layout";
import { useId, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { TradeSide } from "@/components/investment-direction-chips";
import { InvestmentFxRateField } from "@/components/investment-fx-rate-field";
import {
  CREATE_SYMBOL_ID,
  defaultNewInstrumentCurrency,
  InvestmentSymbolQuickPick,
  type InstrumentKind,
} from "@/components/investment-symbol-quick-pick";
import { MoneyCyclePill } from "@/components/money-cycle-pill";
import { MoneyInputGroup } from "@/components/money-input-group";
import { localDateString } from "@/components/money-date-quick-pick";
import { MoneyEntryCalendar } from "@/components/money-entry-calendar";
import { formatDateDDMMYYYY } from "@/lib/money-date-calendar";
import { MoneyFilterPickerSkeleton } from "@/components/money-dashboard-skeleton";
import { MoneyUsageQuickPick } from "@/components/money-usage-quick-pick";
import { useWorkspaceCurrency } from "@/components/money-workspace-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InstrumentLedgerDefaultsFields } from "@/components/instrument-ledger-defaults-fields";
import { Textarea } from "@/components/ui/textarea";
import { formatQuantityDisplay } from "@/lib/investment-services/positions";
import { parseMajorToMinor } from "@/lib/format-money";
import { defaultContractSize } from "@/lib/investment-contract-size";
import { convertSignedMajorToMinor } from "@/lib/investment-fx";
import { investmentGraphQLRequest } from "@/lib/investment-gql-client";
import {
  INVESTMENT_ACTIVITY_CLOSE_MUTATION,
  INVESTMENT_ACTIVITY_CREATE_MUTATION,
  INVESTMENT_ACTIVITY_REALIZE_MUTATION,
  INVESTMENT_INSTRUMENT_CREATE_MUTATION,
} from "@/lib/investment-gql-documents";
import {
  investmentFxRateQueryOptions,
  investmentInstrumentsQueryOptions,
  investmentOpenActivitiesQueryOptions,
  investmentTopQuantitiesQueryOptions,
} from "@/lib/investment-query-options";
import { instrumentLedgerPrefill } from "@/lib/instrument-ledger-prefill";
import { previewTradeResult } from "@/lib/investment-realized-pnl";
import { categoriesOfKind } from "@/lib/money-category-ui";
import { moneyCompactChipCls } from "@/lib/money-quick-pick-chip-cls";
import {
  invalidateLinkedInvestmentActivityQueries,
  moneyFormLookupsQueryOptions,
} from "@/lib/money-query-options";
import { toUserFacingMessage } from "@/lib/user-facing-error";
import { useNotify } from "@/components/notification-provider";

const FORM_MODES = [
  { value: "trade", label: "Trade" },
  { value: "open", label: "Open" },
  { value: "close", label: "Close" },
] as const;

const MODE_HINTS: Record<FormMode, string> = {
  trade: "Buy or sell in one step — cash and P&L post immediately.",
  open: "Start an open lot; cash books when you close it.",
  close: "Close an open lot and realize P&L.",
};

type FormMode = (typeof FORM_MODES)[number]["value"];

function resolvePriceCurrency(input: {
  mode: FormMode;
  openInstrumentCurrency?: string | null;
  createNewInstrument: boolean;
  newCurrency: string;
  selectedInstrumentCurrency?: string | null;
}): string | null {
  if (input.mode === "close") {
    return input.openInstrumentCurrency?.trim().toUpperCase() || null;
  }
  if (input.createNewInstrument) return input.newCurrency;
  return input.selectedInstrumentCurrency?.trim().toUpperCase() || null;
}

function resolveFxRateInput(input: {
  needsFx: boolean;
  rateTouched: boolean;
  rateDraft: string;
  queriedRate?: number | null;
}): string {
  if (!input.needsFx) return "1";
  if (input.rateTouched) return input.rateDraft;
  if (input.queriedRate != null) return String(input.queriedRate);
  return input.rateDraft;
}

function resolveContractSizeForPreview(input: {
  mode: FormMode;
  closeContractSize?: string | null;
  createNewInstrument: boolean;
  newContractSize: string;
  selectedContractSize?: string | null;
}): string {
  if (input.mode === "close") return input.closeContractSize ?? "1";
  if (input.createNewInstrument) return input.newContractSize.trim() || "1";
  return input.selectedContractSize ?? "1";
}

export function InvestmentOpenCloseForm({
  initialInstrumentId,
  initialMode,
  initialOpenActivityId,
}: {
  initialInstrumentId?: string | null;
  initialMode?: string | null;
  initialOpenActivityId?: string | null;
}) {
  const notify = useNotify();
  const queryClient = useQueryClient();
  const { workspaceReady, defaultCurrency } = useWorkspaceCurrency();

  const lookups = useQuery({
    ...moneyFormLookupsQueryOptions(),
    enabled: workspaceReady,
  });
  const instrumentsQuery = useQuery({
    ...investmentInstrumentsQueryOptions(),
    enabled: workspaceReady,
  });
  const openQuery = useQuery({
    ...investmentOpenActivitiesQueryOptions(),
    enabled: workspaceReady,
  });
  const topQuantitiesQuery = useQuery({
    ...investmentTopQuantitiesQueryOptions(),
    enabled: workspaceReady,
  });

  const accounts = useMemo(
    () => lookups.data?.moneyAccounts ?? [],
    [lookups.data?.moneyAccounts],
  );
  const categories = useMemo(
    () => lookups.data?.moneyCategories ?? [],
    [lookups.data?.moneyCategories],
  );
  const topQuantities = useMemo(
    () => topQuantitiesQuery.data ?? [],
    [topQuantitiesQuery.data],
  );
  const [entryPanel, setEntryPanel] = useState<"date" | "more" | "symbol" | null>(null);
  const entryPanelId = useId();
  const dateButton = useRef<HTMLButtonElement>(null);

  const [mode, setMode] = useState<FormMode>(() =>
    initialMode === "trade" || initialMode === "open" || initialMode === "close"
      ? initialMode
      : "trade",
  );
  const [instrumentId, setInstrumentId] = useState(
    () => initialInstrumentId ?? "",
  );
  const [createNewInstrument, setCreateNewInstrument] = useState(false);
  const [newKind, setNewKind] = useState<InstrumentKind>("stocks");
  const [newSymbol, setNewSymbol] = useState("");
  const [newContractSize, setNewContractSize] = useState("1");
  const [newCurrency, setNewCurrency] = useState(() =>
    defaultNewInstrumentCurrency(defaultCurrency),
  );
  const [newMoneyAccountId, setNewMoneyAccountId] = useState("");
  const [newIncomeCategoryId, setNewIncomeCategoryId] = useState("");
  const [newExpenseCategoryId, setNewExpenseCategoryId] = useState("");
  const [closeCategoryId, setCloseCategoryId] = useState("");
  const [side, setSide] = useState<TradeSide>("buy");
  const [quantity, setQuantity] = useState("");
  const [openPrice, setOpenPrice] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfit, setTakeProfit] = useState("");
  const [notes, setNotes] = useState("");
  const [activityDate, setActivityDate] = useState(localDateString);
  const [openActivityId, setOpenActivityId] = useState(
    () => initialOpenActivityId ?? "",
  );
  const [closePrice, setClosePrice] = useState("");
  const [closeFee, setCloseFee] = useState("");
  const [rateDraft, setRateDraft] = useState("1");
  const [rateTouched, setRateTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const activeInstruments =
    instrumentsQuery.data?.filter((i) => !i.archived) ?? [];
  const selectedOpen = openQuery.data?.find((r) => r.id === openActivityId);
  const selectedInstrument = activeInstruments.find((i) => i.id === instrumentId);
  const closeInstrument = instrumentsQuery.data?.find(
    (i) => i.id === selectedOpen?.instrumentId,
  );
  const priceCurrency = resolvePriceCurrency({
    mode,
    openInstrumentCurrency: selectedOpen?.instrumentCurrency,
    createNewInstrument,
    newCurrency,
    selectedInstrumentCurrency: selectedInstrument?.currency,
  });
  const workspaceCurrency = defaultCurrency.trim().toUpperCase();
  const needsFx =
    (mode === "close" || mode === "trade") &&
    priceCurrency != null &&
    priceCurrency !== workspaceCurrency;
  const fxQuery = useQuery({
    ...investmentFxRateQueryOptions(
      priceCurrency ?? workspaceCurrency,
      workspaceCurrency,
    ),
    enabled: workspaceReady && needsFx && priceCurrency != null,
  });
  const rateInput = resolveFxRateInput({
    needsFx,
    rateTouched,
    rateDraft,
    queriedRate: fxQuery.data?.rate,
  });
  const effectiveRate = useMemo(() => {
    if (!needsFx) return 1;
    const n = Number(rateInput.replace(/,/g, ""));
    return Number.isFinite(n) && n > 0 ? n : null;
  }, [needsFx, rateInput]);

  const contractSizeForPreview = resolveContractSizeForPreview({
    mode,
    closeContractSize: closeInstrument?.contractSize,
    createNewInstrument,
    newContractSize,
    selectedContractSize: selectedInstrument?.contractSize,
  });

  const closePnlSign = useMemo(() => {
    if (mode !== "close" && mode !== "trade") return null;
    const feeCurrency = priceCurrency ?? defaultCurrency;
    const feeMinor =
      closeFee.trim() === ""
        ? 0
        : parseMajorToMinor(closeFee, feeCurrency);
    if (feeMinor == null) return null;

    let lots: number;
    let open: number;
    let close: number;
    let tradeSide: TradeSide;
    if (mode === "close") {
      if (!selectedOpen) return null;
      lots = Number(selectedOpen.quantity);
      open = Number(selectedOpen.openPrice);
      close = Number(closePrice);
      tradeSide = selectedOpen.type === "sell" ? "sell" : "buy";
    } else {
      lots = Number(quantity);
      open = Number(openPrice);
      close = Number(closePrice);
      tradeSide = side;
    }

    const preview = previewTradeResult({
      side: tradeSide,
      lots,
      contractSize: contractSizeForPreview,
      openPrice: open,
      closePrice: close,
      closeFeeMinor: feeMinor,
      currency: feeCurrency,
    });
    if (!preview || effectiveRate == null) return null;
    try {
      return convertSignedMajorToMinor({
        fromMajor: preview.signedMajor,
        fromCurrency: feeCurrency,
        toCurrency: workspaceCurrency,
        rateToPerFrom: effectiveRate,
      });
    } catch {
      return preview.signedMajor;
    }
  }, [
    closeFee,
    closePrice,
    contractSizeForPreview,
    defaultCurrency,
    effectiveRate,
    mode,
    openPrice,
    priceCurrency,
    quantity,
    selectedOpen,
    side,
    workspaceCurrency,
  ]);

  const ledgerInstrument = mode === "close" ? closeInstrument : selectedInstrument;
  const closePrefill = instrumentLedgerPrefill(
    ledgerInstrument
      ? {
          moneyAccountId: ledgerInstrument.moneyAccountId,
          incomeCategoryId: ledgerInstrument.incomeCategoryId,
          expenseCategoryId: ledgerInstrument.expenseCategoryId,
        }
      : createNewInstrument && mode === "trade"
        ? {
            moneyAccountId: newMoneyAccountId || null,
            incomeCategoryId: newIncomeCategoryId || null,
            expenseCategoryId: newExpenseCategoryId || null,
          }
        : null,
    closePnlSign,
  );
  const closeCategoryKind =
    closePnlSign == null ? null : closePnlSign >= 0 ? "income" : "expense";
  const closeCategoryValid =
    closeCategoryKind != null &&
    categoriesOfKind(categories, closeCategoryKind).some(
      (c) => c.id === closeCategoryId,
    );
  const effectiveCloseCategoryId = closeCategoryValid
    ? closeCategoryId
    : closePrefill.categoryId ?? "";

  const openActivityItems = useMemo(
    () =>
      (openQuery.data ?? []).map((row) => ({
        id: row.id,
        label: `${row.instrumentSymbol} · ${row.type} · ${row.quantity ?? "?"} @ ${row.openPrice ?? "?"}`,
      })),
    [openQuery.data],
  );

  async function ensureInstrumentId(): Promise<string> {
    if (!createNewInstrument) {
      if (!instrumentId) throw new Error("Select or create a symbol.");
      return instrumentId;
    }
    const symbol = newSymbol.trim();
    if (!symbol) {
      throw new Error("Enter a symbol for the new instrument.");
    }
    if (!newMoneyAccountId || !newIncomeCategoryId || !newExpenseCategoryId) {
      throw new Error(
        "Pick an account, profit category, and loss category for the new symbol.",
      );
    }
    const created = await investmentGraphQLRequest<{
      investmentInstrumentCreate: { id: string };
    }>(INVESTMENT_INSTRUMENT_CREATE_MUTATION, {
      input: {
        kind: newKind,
        symbol,
        currency: newCurrency,
        contractSize:
          newContractSize.trim() || defaultContractSize(newKind, symbol),
        moneyAccountId: newMoneyAccountId,
        incomeCategoryId: newIncomeCategoryId,
        expenseCategoryId: newExpenseCategoryId,
      },
    });
    const resolvedInstrumentId = created.investmentInstrumentCreate.id;
    setInstrumentId(resolvedInstrumentId);
    setCreateNewInstrument(false);
    return resolvedInstrumentId;
  }

  function parseFeeMinor(currency: string): number {
    const feeMinor =
      closeFee.trim() === "" ? 0 : parseMajorToMinor(closeFee, currency);
    if (feeMinor == null || feeMinor < 0) {
      throw new Error("Fee cannot be negative.");
    }
    return feeMinor;
  }

  async function submitClose() {
    if (!openActivityId) throw new Error("Pick an open activity.");
    const close = Number(closePrice);
    if (!Number.isFinite(close) || close <= 0) {
      throw new Error("Close price must be positive.");
    }
    const feeCurrency = priceCurrency ?? defaultCurrency;
    const feeMinor = parseFeeMinor(feeCurrency);
    if (effectiveRate == null) {
      throw new Error("Enter a positive FX rate to the workspace currency.");
    }
    await investmentGraphQLRequest(INVESTMENT_ACTIVITY_CLOSE_MUTATION, {
      input: {
        id: openActivityId,
        closePrice: closePrice.trim(),
        feeMinor,
        activityDate,
        notes: notes.trim() || null,
        categoryId: effectiveCloseCategoryId || null,
        fxRate: effectiveRate,
      },
    });
    notify.success("Activity closed", "P&L was posted to Money.");
    setOpenActivityId("");
    setClosePrice("");
    setCloseFee("");
  }

  async function submitTrade() {
    const resolvedInstrumentId = await ensureInstrumentId();
    if (!priceCurrency) {
      throw new Error("Select a symbol so its currency can be used.");
    }
    const vol = Number(quantity);
    const open = Number(openPrice);
    const close = Number(closePrice);
    if (!Number.isFinite(vol) || vol <= 0) {
      throw new Error("Quantity must be positive.");
    }
    if (!Number.isFinite(open) || open <= 0) {
      throw new Error("Open price must be positive.");
    }
    if (!Number.isFinite(close) || close <= 0) {
      throw new Error("Close price must be positive.");
    }
    if (effectiveRate == null) {
      throw new Error("Enter a positive FX rate to the workspace currency.");
    }
    const feeMinor = parseFeeMinor(priceCurrency);
    await investmentGraphQLRequest(INVESTMENT_ACTIVITY_REALIZE_MUTATION, {
      input: {
        instrumentId: resolvedInstrumentId,
        activityDate,
        type: side,
        priceCurrency,
        fxRate: effectiveRate,
        quantity: quantity.trim(),
        openPrice: openPrice.trim(),
        closePrice: closePrice.trim(),
        feeMinor,
        notes: notes.trim() || null,
        categoryId: effectiveCloseCategoryId || null,
      },
    });
    notify.success("Trade saved", "P&L was posted to Money.");
    setQuantity("");
    setOpenPrice("");
    setClosePrice("");
    setCloseFee("");
  }

  async function submitOpen() {
    const resolvedInstrumentId = await ensureInstrumentId();
    const vol = Number(quantity);
    const price = Number(openPrice);
    if (!Number.isFinite(vol) || vol <= 0) {
      throw new Error("Quantity must be positive.");
    }
    if (!Number.isFinite(price) || price <= 0) {
      throw new Error("Open price must be positive.");
    }
    await investmentGraphQLRequest(INVESTMENT_ACTIVITY_CREATE_MUTATION, {
      input: {
        instrumentId: resolvedInstrumentId,
        activityDate,
        type: side,
        quantity: quantity.trim(),
        openPrice: openPrice.trim(),
        stopLoss: stopLoss.trim() || null,
        takeProfit: takeProfit.trim() || null,
        amountMinor: 0,
        notes: notes.trim() || null,
      },
    });
    notify.success("Position opened", "No cash was booked yet.", {
      href: "/investments",
      label: "View investments",
    });
    setQuantity("");
    setOpenPrice("");
    setStopLoss("");
    setTakeProfit("");
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === "close") await submitClose();
      else if (mode === "trade") await submitTrade();
      else await submitOpen();
      await invalidateLinkedInvestmentActivityQueries(queryClient);
    } catch (err) {
      notify.error(
        "Couldn’t save activity",
        toUserFacingMessage(err, "Something went wrong"),
      );
    } finally {
      setSubmitting(false);
    }
  }

  const lookupsPending =
    !workspaceReady || instrumentsQuery.isPending || lookups.isPending;
  const openPending = !workspaceReady || openQuery.isPending;

  const fxHint = fxQuery.isError
    ? "Could not fetch Yahoo rate. Enter it yourself."
    : fxQuery.isFetching
      ? "Fetching rate…"
      : "Override if needed.";

  const feeHint = priceCurrency
    ? `Optional, in ${priceCurrency}. Includes commission.`
    : "Optional. Includes commission.";

  const submitLabel = submitting
    ? "Saving…"
    : mode === "trade"
      ? "Record trade"
      : mode === "open"
        ? "Open position"
        : "Close position";
  const submitHint =
    mode === "open"
      ? "No cash booked until you close the lot."
      : "Posts profit as income or loss as expense.";

  return (
    <form
      className={FINANCE_ENTRY_LAYOUT}
      onSubmit={(e) => void onSubmit(e)}
    >
      <FinanceEntryAmount
        label={mode === "close" ? "Close price" : "Open price"}
        currency={priceCurrency}
        value={mode === "close" ? closePrice : openPrice}
        onChange={(event) => (mode === "close" ? setClosePrice : setOpenPrice)(event.target.value)}
        inputMode="decimal"
        required
      />
      <div className="grid min-w-0 gap-4">
        <div className={FINANCE_ENTRY_PICKERS} data-entry-pickers>
          <MoneyCyclePill
            label="Activity type"
            value={mode}
            onClick={() => {
              const index = FORM_MODES.findIndex(({ value }) => value === mode);
              setMode(FORM_MODES[(index + 1) % FORM_MODES.length].value);
              if (entryPanel === "symbol") setEntryPanel(null);
            }}
          />
          <FinanceEntryPanelButton
            ref={dateButton}
            aria-label="Activity date"
            open={entryPanel === "date"}
            panelId={`${entryPanelId}-date`}
            onClick={() => setEntryPanel(entryPanel === "date" ? null : "date")}
          >
            {formatDateDDMMYYYY(activityDate)}
          </FinanceEntryPanelButton>
          {mode === "close" ? (
            openPending ? (
              <MoneyFilterPickerSkeleton />
            ) : (
              <MoneyUsageQuickPick
                rowPicker="option"
                rowPickerAppearance="filter"
                hideLegend
                legend="Open activity"
                ariaLabel="Open activity"
                required
                items={openActivityItems}
                selectedId={openActivityId}
                onSelect={(id) => {
                  setRateTouched(false);
                  setRateDraft("1");
                  setOpenActivityId(id);
                }}
                otherLabel="Other activity"
                searchPlaceholder="Search open activities…"
                emptyMessage="No open activities to close."
              />
            )
          ) : (
            lookupsPending ? (
              <MoneyFilterPickerSkeleton />
            ) : (
              <InvestmentSymbolQuickPick
                filterPicker
                pickerOpen={entryPanel === "symbol"}
                onPickerOpenChange={(open) => setEntryPanel(open ? "symbol" : null)}
                instruments={activeInstruments}
                selectedId={instrumentId}
                createNew={createNewInstrument}
                onSelect={(id) => {
                  setRateTouched(false);
                  setRateDraft("1");
                  if (id === CREATE_SYMBOL_ID) {
                    setCreateNewInstrument(true);
                    setInstrumentId("");
                    return;
                  }
                  setCreateNewInstrument(false);
                  setInstrumentId(id);
                }}
                newKind={newKind}
                newSymbol={newSymbol}
                newContractSize={newContractSize}
                newCurrency={newCurrency}
                onNewKind={setNewKind}
                onNewSymbol={setNewSymbol}
                onNewContractSize={setNewContractSize}
                onNewCurrency={(code) => {
                  setRateTouched(false);
                  setRateDraft("1");
                  setNewCurrency(code);
                }}
                createExtras={
                  <InstrumentLedgerDefaultsFields
                    accounts={accounts}
                    categories={categories}
                    moneyAccountId={newMoneyAccountId}
                    incomeCategoryId={newIncomeCategoryId}
                    expenseCategoryId={newExpenseCategoryId}
                    onMoneyAccountId={setNewMoneyAccountId}
                    onIncomeCategoryId={setNewIncomeCategoryId}
                    onExpenseCategoryId={setNewExpenseCategoryId}
                  />
                }
              />
            )
          )}
          {mode !== "close" && (
            <>
              <MoneyCyclePill
                label="Direction"
                value={side}
                onClick={() => setSide(side === "buy" ? "sell" : "buy")}
              />
              <FinanceEntryNumber
                label="Quantity"
                suffix="Lots"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                inputMode="decimal"
                required
              />
            </>
          )}
          {mode === "trade" && (
            <FinanceEntryNumber
              label="Close price"
              suffix={priceCurrency ?? undefined}
              value={closePrice}
              onChange={(event) => setClosePrice(event.target.value)}
              inputMode="decimal"
              required
            />
          )}

          <FinanceEntryPanelButton
            more
            open={entryPanel === "more"}
            panelId={`${entryPanelId}-more`}
            onClick={() => setEntryPanel(entryPanel === "more" ? null : "more")}
          >
            More
          </FinanceEntryPanelButton>
        </div>
        {entryPanel === "date" && (
          <MoneyEntryCalendar
            id={`${entryPanelId}-date`}
            label="Activity date picker"
            value={activityDate}
            onSelect={(date) => {
              setActivityDate(date);
              setEntryPanel(null);
              dateButton.current?.focus();
            }}
            onDismiss={() => {
              setEntryPanel(null);
              dateButton.current?.focus();
            }}
          />
        )}
        <div
          id={`${entryPanelId}-more`}
          role="group"
          aria-label="More details"
          className={FINANCE_ENTRY_MORE_PANEL}
          hidden={entryPanel !== "more"}
        >
          {mode !== "open" && (
            <FinanceEntryNumber
              label="Fee"
              suffix={priceCurrency ?? undefined}
              value={closeFee}
              onChange={(event) => setCloseFee(event.target.value)}
              inputMode="decimal"
            />
          )}
          {feeHint && mode !== "open" && <p className="text-sm text-muted">{feeHint}</p>}
          {mode === "close" && selectedOpen && (
            <p className="text-sm text-muted">
              SL {selectedOpen.stopLoss ?? "—"} · TP {selectedOpen.takeProfit ?? "—"}
            </p>
          )}
          {mode !== "close" && topQuantities.length > 0 && (
            <div role="group" aria-label="Recent quantities" className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="text-sm text-muted">Recent quantities</span>
              {topQuantities.map(({ quantity: recent }) => {
                const label = formatQuantityDisplay(recent);
                return (
                  <button key={recent} type="button" title={`Use ${label} lots`}
                    onClick={() => setQuantity(label)} className={moneyCompactChipCls(quantity === label)}>
                    {label}
                  </button>
                );
              })}
            </div>
          )}
          {mode === "open" ? (
            <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr))]">
              <Field label="Stop loss">
                <MoneyInputGroup
                  variant="currency"
                  currency={priceCurrency}
                  value={stopLoss}
                  onChange={setStopLoss}
                  aria-label="Stop loss"
                />
              </Field>
              <Field label="Take profit">
                <MoneyInputGroup
                  variant="currency"
                  currency={priceCurrency}
                  value={takeProfit}
                  onChange={setTakeProfit}
                  aria-label="Take profit"
                />
              </Field>
            </div>
          ) : null}
          {closePnlSign != null ? (
            lookupsPending ? (
              <MoneyFilterPickerSkeleton />
            ) : (
              <MoneyUsageQuickPick
                rowPicker="category"
                rowPickerAppearance="filter"
                hideLegend
                legend="Category"
                ariaLabel="Category"
                items={categoriesOfKind(
                  categories,
                  closePnlSign >= 0 ? "income" : "expense",
                ).map((c) => ({
                  id: c.id,
                  label: c.name,
                  usageCount: c.usageCount,
                }))}
                selectedId={effectiveCloseCategoryId}
                onSelect={setCloseCategoryId}
                otherLabel="Other category"
                searchPlaceholder="Search categories…"
                emptyMessage="No categories yet."
              />
            )
          ) : null}
          <Field label="Activity notes" className="mt-2">
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
      </div>
      <p className="text-sm text-muted">{MODE_HINTS[mode]}</p>
      {needsFx && priceCurrency ? (
        <InvestmentFxRateField
          fromCurrency={priceCurrency}
          toCurrency={workspaceCurrency}
          value={rateInput}
          onChange={(next) => {
            setRateTouched(true);
            setRateDraft(next);
          }}
          hint={fxHint}
          required
        />
      ) : null}

      <div className="grid gap-2">
        <Button
          type="submit"
          className="w-full"
          disabled={submitting || !workspaceReady}
          aria-busy={submitting}
        >
          {submitLabel}
        </Button>
        <span aria-live="polite" className="text-sm text-muted">
          {submitHint}
        </span>
      </div>
    </form>
  );
}
