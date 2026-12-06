"use client";

import { presentClientError, queryErrorMessage } from "@/lib/user-facing-error";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useMemo, useRef, useState } from "react";
import { MoneyUsageQuickPick } from "@/components/money-usage-quick-pick";
import {
  MoneyLookupQuickPickSkeleton,
  MoneyQuickPickGroupSkeleton,
} from "@/components/money-dashboard-skeleton";
import {
  joinDateTimeLocal,
  MoneyDateQuickPick,
  splitDateTimeLocal,
} from "@/components/money-date-quick-pick";
import { useWorkspaceCurrency } from "@/components/money-workspace-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { MoneyQuickAddSkeleton } from "@/components/money-analytics-skeleton";
import { MoneyNLInputBar } from "@/components/money-nl-input-bar";
import { parseTransactionNL } from "@/lib/money-nl-parser";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import { MONEY_COLD_FORM_EMPTY } from "@/lib/money-cold-path-copy";
import {
  moneyQuickPickChipCls,
  moneyQuickPickGroupCls,
} from "@/lib/money-quick-pick-chip-cls";
import {
  categoriesOfKind,
  moneyCategoryById,
  moneyCategoryLabel,
  moneyCategorySelectGroups,
} from "@/lib/money-category-ui";
import {
  formatMinor,
  getCurrencySymbol,
  minorToMajorInput,
  parseMajorToMinor,
} from "@/lib/format-money";
import { moneyGraphQLRequest } from "@/lib/gql-client";
import {
  MONEY_TRANSACTION_DELETE_MUTATION,
  MONEY_TRANSACTION_UPDATE_MUTATION,
} from "@/lib/money-gql-documents";
import {
  findCachedMoneyTransaction,
  invalidateMoneyWorkspaceQueries,
  moneyFormLookupsQueryOptions,
  moneyTransactionQueryOptions,
  type MoneyTransactionDetail,
} from "@/lib/money-query-options";

type TxPayload = MoneyTransactionDetail;

const KIND_OPTIONS = [
  { value: "expense", label: "Expense", description: "Money out" },
  { value: "income", label: "Income", description: "Money in" },
  { value: "transfer", label: "Transfer", description: "Between accounts" },
] as const;

function isoToDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function resolveTransactionEditReturnTo(raw: string | null): string {
  if (
    raw === "/money" ||
    raw === "/money/spending" ||
    raw === "/money/transactions" ||
    raw === "/money/bills" ||
    raw === "/money/savings" ||
    raw === "/money/loans" ||
    raw === "/loans" ||
    raw === "/money/insights" ||
    raw === "/money/analytics" ||
    raw === "/investments" ||
    raw === "/investments/insights"
  ) {
    if (raw === "/money/transactions" || raw === "/money/spending") return "/money";
    if (raw === "/money/analytics") return "/money/insights";
    if (raw === "/money/loans") return "/loans";
    return raw;
  }
  return "/money";
}

export function TransactionEditForm({
  transactionId,
  returnTo: returnToProp,
  variant = "page",
  onClose,
  onSaved,
}: {
  transactionId: string;
  returnTo?: string | null;
  variant?: "page" | "modal" | "inline";
  onClose?: () => void;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const returnTo = resolveTransactionEditReturnTo(returnToProp ?? null);
  const inline = variant === "inline";
  const isModal = variant === "modal";
  const extraFieldsId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const writeLock = useRef(false);
  const [allFieldsOpen, setAllFieldsOpen] = useState(false);
  const { defaultCurrency, workspaceId, workspaceReady } = useWorkspaceCurrency();
  const workspaceKey = workspaceId ?? "";
  const canRunMoneyQueries =
    workspaceReady && workspaceKey !== "" && typeof window !== "undefined";

  const formLookupsQuery = useQuery({
    ...moneyFormLookupsQueryOptions(),
    enabled: canRunMoneyQueries,
  });
  const transactionQuery = useQuery({
    ...moneyTransactionQueryOptions(workspaceKey, transactionId),
    enabled: canRunMoneyQueries,
    placeholderData: () =>
      inline ? undefined : findCachedMoneyTransaction(queryClient, workspaceKey, transactionId) ??
      undefined,
  });

  const accounts = useMemo(
    () => formLookupsQuery.data?.moneyAccounts ?? [],
    [formLookupsQuery.data?.moneyAccounts],
  );
  const categories = useMemo(
    () => formLookupsQuery.data?.moneyCategories ?? [],
    [formLookupsQuery.data?.moneyCategories],
  );
  const merchants = useMemo(
    () => formLookupsQuery.data?.moneyMerchants ?? [],
    [formLookupsQuery.data?.moneyMerchants],
  );
  const tags = useMemo(
    () => formLookupsQuery.data?.moneyTags ?? [],
    [formLookupsQuery.data?.moneyTags],
  );

  const loaded =
    transactionQuery.data && transactionQuery.data.id === transactionId
      ? transactionQuery.data
      : null;

  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [kind, setKind] = useState<TxPayload["kind"]>("expense");
  const [amountMajor, setAmountMajor] = useState("");
  const [occurredAt, setOccurredAt] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [categoryEmptyOnOther, setCategoryEmptyOnOther] = useState(false);
  const [merchantId, setMerchantId] = useState("");
  const [notes, setNotes] = useState("");
  const [excludeFromAnalyticsAndBudget, setExcludeFromAnalyticsAndBudget] =
    useState(false);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [hydratedId, setHydratedId] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const transactionReady =
    transactionQuery.isSuccess ||
    (!!transactionQuery.data && transactionQuery.data.id === transactionId);
  const loading =
    !canRunMoneyQueries ||
    (formLookupsQuery.isPending && !formLookupsQuery.data) ||
    (!transactionReady && transactionQuery.isPending);
  const loadError =
    queryErrorMessage(formLookupsQuery.error) ??
    queryErrorMessage(transactionQuery.error) ??
    (transactionQuery.isSuccess && transactionQuery.data == null
      ? "Transaction not found"
      : null);

  if (transactionId !== hydratedId && loaded?.id === transactionId) {
    setHydratedId(loaded.id);
    setErr(null);
    setAccountId(loaded.accountId);
    setKind(loaded.kind);
    setAmountMajor(minorToMajorInput(loaded.amountMinor, defaultCurrency));
    setOccurredAt(isoToDatetimeLocal(loaded.occurredAt));
    setCategoryId(loaded.categoryId ?? "");
    setCategoryEmptyOnOther(!loaded.categoryId);
    setMerchantId(loaded.merchantId ?? "");
    setNotes(loaded.notes ?? "");
    setExcludeFromAnalyticsAndBudget(loaded.excludeFromAnalyticsAndBudget);
    setSelectedTagIds([...loaded.tagIds]);
    setToAccountId("");
  } else if (
    hydratedId !== null &&
    transactionId !== hydratedId &&
    !loaded
  ) {
    setHydratedId(null);
  }

  const visibleCategories = useMemo(
    () =>
      kind === "transfer"
        ? []
        : categoriesOfKind(categories, kind),
    [categories, kind],
  );
  const categoryById = useMemo(
    () => moneyCategoryById(visibleCategories),
    [visibleCategories],
  );
  const allCategoriesById = useMemo(() => moneyCategoryById(categories), [categories]);
  const categorySelectGroups = useMemo(
    () => moneyCategorySelectGroups(visibleCategories),
    [visibleCategories],
  );
  const accountQuickItems = useMemo(
    () =>
      accounts.map((a) => ({
        id: a.id,
        label: a.name,
        usageCount: a.usageCount,
      })),
    [accounts],
  );
  const accountBalanceById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.balanceMinor ?? 0] as const)),
    [accounts],
  );
  const categoryQuickItems = useMemo(
    () =>
      visibleCategories.map((c) => ({
        id: c.id,
        label: moneyCategoryLabel(c, categoryById),
        usageCount: c.usageCount,
      })),
    [visibleCategories, categoryById],
  );
  const categoryPickerItems = useMemo(() => {
    const none = { id: "", label: "No category", isChild: false as const };
    const fromGroups = categorySelectGroups.flatMap((g) =>
      g.type === "single"
        ? [
            {
              id: g.category.id,
              label: moneyCategoryLabel(g.category, categoryById),
              isChild: false as const,
            },
          ]
        : [
            {
              id: g.parent.id,
              label: `${g.parent.name} (all)`,
              isChild: false as const,
            },
            ...g.children.map((c) => ({
              id: c.id,
              label: moneyCategoryLabel(c, categoryById),
              isChild: true as const,
            })),
          ],
    );
    return [none, ...fromGroups];
  }, [categorySelectGroups, categoryById]);
  const merchantQuickItems = useMemo(
    () =>
      merchants.map((m) => ({
        id: m.id,
        label: m.name,
        usageCount: m.usageCount,
      })),
    [merchants],
  );
  const toAccountOptions = useMemo(
    () => accounts.filter((a) => a.id !== accountId),
    [accounts, accountId],
  );
  const effectiveToAccountId = useMemo(() => {
    if (kind !== "transfer") return "";
    if (
      toAccountId &&
      toAccountId !== accountId &&
      toAccountOptions.some((a) => a.id === toAccountId)
    ) {
      return toAccountId;
    }
    return toAccountOptions[0]?.id ?? "";
  }, [kind, toAccountId, accountId, toAccountOptions]);

  const [prevKind, setPrevKind] = useState(kind);
  if (kind !== prevKind) {
    setPrevKind(kind);
    if (categoryId && !visibleCategories.some((c) => c.id === categoryId)) {
      setCategoryId("");
      setCategoryEmptyOnOther(false);
    }
  }

  const toggleTag = (id: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const finishSuccess = async () => {
    await invalidateMoneyWorkspaceQueries(queryClient);
    onSaved?.();
    if (isModal || inline) {
      onClose?.();
    } else {
      router.push(returnTo);
    }
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (writeLock.current || !loaded) return;
    setErr(null);
    const minor = parseMajorToMinor(amountMajor, defaultCurrency);
    if (!accountId) {
      setErr("Pick an account");
      return;
    }
    if (minor == null || minor <= 0) {
      setErr("Invalid amount");
      return;
    }
    if (kind === "transfer" && !effectiveToAccountId) {
      setErr("Pick a destination account");
      return;
    }
    if (kind === "transfer" && effectiveToAccountId === accountId) {
      setErr("From and destination accounts must be different");
      return;
    }
    writeLock.current = true;
    setSaving(true);
    try {
      const payload = {
        accountId,
        kind,
        amountMinor: minor,
        occurredAt: new Date(occurredAt).toISOString(),
        toAccountId: kind === "transfer" ? effectiveToAccountId : null,
        categoryId: kind === "transfer" ? null : categoryId || null,
        merchantId: kind === "transfer" ? null : merchantId || null,
        notes: notes.trim() ? notes.trim() : null,
        tagIds: selectedTagIds,
        excludeFromAnalyticsAndBudget,
      };
      await moneyGraphQLRequest(MONEY_TRANSACTION_UPDATE_MUTATION, {
        id: transactionId,
        input: payload,
      });
      await finishSuccess();
    } catch (e: unknown) {
      setErr(presentClientError("transaction-edit-form", e));
    } finally {
      writeLock.current = false;
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (writeLock.current || !loaded) return;
    if (
      !window.confirm(
        "Delete this transaction? This cannot be undone.",
      )
    ) {
      return;
    }
    setErr(null);
    writeLock.current = true;
    setDeleting(true);
    try {
      await moneyGraphQLRequest(MONEY_TRANSACTION_DELETE_MUTATION, {
        id: transactionId,
      });
      await finishSuccess();
    } catch (e: unknown) {
      setErr(presentClientError("transaction-edit-form", e));
    } finally {
      writeLock.current = false;
      setDeleting(false);
    }
  }

  if (loading) {
    if (inline) return <MoneyQuickAddSkeleton editing />;
    return (
      <div
        className={
          isModal
            ? "space-y-4"
            : "mx-auto min-w-0 max-w-2xl space-y-4"
        }
        role="status"
        aria-busy="true"
        aria-live="polite"
        aria-label="Loading transaction"
      >
        <div className="divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface">
          <div className="grid gap-1.5 p-4">
            <Skeleton className="h-4 w-12 rounded-[var(--radius-sm)]" />
            <MoneyQuickPickGroupSkeleton widths={["w-24", "w-20", "w-24"]} />
          </div>
          <div className="grid gap-2 p-4">
            <Skeleton className="h-4 w-16 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-12 w-full rounded-[var(--radius-md)]" />
          </div>
          <div className="p-4">
            <MoneyLookupQuickPickSkeleton legend="Category" withPct inlineSearch otherChipLabel="Search categories" />
          </div>
          <div className="p-4">
            <MoneyLookupQuickPickSkeleton legend="Account" required withPct inlineSearch otherChipLabel="Search accounts" />
          </div>
          <div className="grid gap-1.5 p-4">
            <Skeleton className="h-4 w-12 rounded-[var(--radius-sm)]" />
            <MoneyQuickPickGroupSkeleton widths={["w-20", "w-24", "w-40"]} />
          </div>
          <div className="p-4">
            <Skeleton className="h-24 w-full rounded-[var(--radius-md)]" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 w-32 rounded-[var(--radius-md)]" />
          <Skeleton className="h-9 w-20 rounded-[var(--radius-md)]" />
        </div>
      </div>
    );
  }

  if (!loaded && loadError) {
    return (
      <div
        className={
          isModal
            ? "flex flex-col gap-3"
            : "mx-auto flex min-w-0 max-w-2xl flex-col gap-3"
        }
      >
        <Alert
          variant="error"
          title="Couldn’t load transaction"
          description={loadError}
        />
      </div>
    );
  }

  if (!loaded) {
    return null;
  }

  return (
    <div
      className={
        isModal || inline
          ? "space-y-4"
          : "mx-auto min-w-0 max-w-2xl space-y-6"
      }
    >
      {err ? <Alert variant="error" title={err} /> : null}
      <div>
        {!inline ? <h2 className="sr-only">Edit transaction</h2> : null}
        <form ref={formRef} className="space-y-6" onSubmit={onSubmit}>
          {inline ? (
            <MoneyNLInputBar
              hideInput
              value=""
              onChange={() => {}}
              parsed={parseTransactionNL("", { accounts: [], categories: [], currency: defaultCurrency })}
              kind={kind}
              onSelectKind={(value) => {
                if (value !== "investment" && value !== "loan") setKind(value);
              }}
              amountMajor={amountMajor}
              onChangeAmount={setAmountMajor}
              currency={defaultCurrency}
              categoryLabel={categoryQuickItems.find((category) => category.id === categoryId)?.label ?? ""}
              accountLabel={accounts.find((account) => account.id === accountId)?.name ?? ""}
              dateLabel={splitDateTimeLocal(occurredAt).date}
              categories={categories.map((category) => ({
                id: category.id,
                kind: category.kind,
                name: moneyCategoryLabel(category, allCategoriesById),
              }))}
              selectedCategoryId={categoryId}
              onSelectCategory={(id) => {
                setCategoryId(id);
                const category = allCategoriesById.get(id);
                if (category) setKind(category.kind);
              }}
              accounts={accounts.map((account) => ({
                id: account.id,
                name: account.name,
                type: account.type,
                balanceLabel: formatMinor(account.balanceMinor, account.currency),
              }))}
              selectedAccountId={accountId}
              onSelectAccount={setAccountId}
              dateValue={splitDateTimeLocal(occurredAt).date}
              onChangeDate={(date) => {
                const { time } = splitDateTimeLocal(occurredAt);
                setOccurredAt(joinDateTimeLocal(date, time));
              }}
              onSubmitShortcut={() => formRef.current?.requestSubmit()}
              showAllFields={allFieldsOpen}
              onToggleAllFields={() => setAllFieldsOpen((open) => !open)}
              extraFieldsId={extraFieldsId}
              submitting={saving}
              submitDisabled={accounts.length === 0 || !accountId || saving || deleting}
              submitLabel="Save changes"
              busyLabel="Saving…"
            />
          ) : null}
          <div className={cn(!inline && "divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface")}>
            {!inline ? <>
            <div className="p-4">
              <fieldset className="grid min-w-0 gap-1.5 text-sm">
                <legend className="text-muted">Type</legend>
                <div
                  role="radiogroup"
                  aria-label="Transaction type"
                  className={moneyQuickPickGroupCls}
                >
                  {KIND_OPTIONS.map(({ value, label, description }) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={kind === value}
                      title={description}
                      onClick={() => {
                        setKind(value);
                        if (value !== "transfer") setToAccountId("");
                      }}
                      className={moneyQuickPickChipCls(kind === value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="p-4">
              <Field label="Amount" required>
                <InputGroup>
                  <InputGroupAddon side="leading" aria-hidden>
                    {getCurrencySymbol(defaultCurrency)}
                  </InputGroupAddon>
                  <InputGroupInput
                    value={amountMajor}
                    onChange={(e) => setAmountMajor(e.target.value)}
                    inputMode="decimal"
                    placeholder={defaultCurrency === "VND" ? "25" : "24.99"}
                    required
                    aria-label="Amount"
                  />
                  <InputGroupAddon side="trailing" aria-hidden>
                    {defaultCurrency}
                  </InputGroupAddon>
                </InputGroup>
              </Field>
            </div>

            {kind !== "transfer" ? (
              <div className="p-4">
                <MoneyUsageQuickPick
                  inlineChips
                  legend="Category"
                  ariaLabel="Category"
                  items={categoryQuickItems}
                  pickerItems={categoryPickerItems}
                  selectedId={categoryId}
                  onSelect={(id) => {
                    setCategoryId(id);
                    setCategoryEmptyOnOther(id === "");
                  }}
                  otherLabel="Select other category"
                  emptyCountsAsOther
                  emptySelectedOnOther={categoryEmptyOnOther}
                  emptyMessage={MONEY_COLD_FORM_EMPTY.categories}
                />
              </div>
            ) : null}

            <div className="p-4">
              <MoneyUsageQuickPick
                inlineChips
                legend="Account"
                ariaLabel="Account"
                required
                items={accountQuickItems}
                selectedId={accountId}
                onSelect={setAccountId}
                otherLabel="Other account"
                emptyMessage={MONEY_COLD_FORM_EMPTY.accounts}
                renderPickerRow={(item) =>
                  formatMinor(
                    accountBalanceById.get(item.id) ?? 0,
                    defaultCurrency,
                  )
                }
              />
            </div>

            </> : null}
            {kind === "transfer" ? (
              <div className="p-4">
                {toAccountOptions.length === 0 ? (
                  <fieldset className="grid min-w-0 gap-1.5 text-sm">
                    <legend className="text-muted">
                      <span className="text-foreground" aria-hidden>
                        *
                      </span>{" "}
                      To Account
                    </legend>
                    <p className="rounded-[var(--radius-sm)] border border-border bg-background px-3 py-2 text-sm text-muted">
                      Add another account to create transfers.
                    </p>
                  </fieldset>
                ) : (
                  <MoneyUsageQuickPick
                    inlineChips
                    legend="To Account"
                    ariaLabel="To Account"
                    required
                    items={toAccountOptions.map((a) => ({
                      id: a.id,
                      label: a.name,
                      usageCount: a.usageCount,
                    }))}
                    selectedId={effectiveToAccountId}
                    onSelect={setToAccountId}
                    otherLabel="Other account"
                    emptyMessage="Add another account to create transfers."
                  />
                )}
              </div>
            ) : null}

            {!inline ? <div className="p-4">
              <MoneyDateQuickPick
                legend="Date"
                ariaLabel="Transaction date"
                value={splitDateTimeLocal(occurredAt).date}
                onChange={(date) => {
                  const { time } = splitDateTimeLocal(occurredAt);
                  setOccurredAt(joinDateTimeLocal(date, time));
                }}
              />
            </div> : null}

            <div
              id={inline ? extraFieldsId : undefined}
              role={inline ? "group" : undefined}
              aria-label={inline ? "Extra fields" : undefined}
              hidden={inline && !allFieldsOpen}
              className={inline
                ? "space-y-4 rounded-[var(--radius-md)] border border-border bg-surface p-4"
                : "divide-y divide-border"}
            >
              <div className={inline ? undefined : "p-4"}>
                <MoneyUsageQuickPick
                  inlineChips
                  legend={inline ? <span className="font-medium text-foreground">Merchant</span> : "Merchant"}
                  ariaLabel="Merchant"
                  items={merchantQuickItems}
                  selectedId={merchantId}
                  onSelect={setMerchantId}
                  otherLabel="Select other merchant"
                  searchPlaceholder={inline ? "Search merchants…" : undefined}
                  compact={inline}
                  allowEmpty
                  emptyLabel={inline ? "No merchant" : undefined}
                  emptyMessage={MONEY_COLD_FORM_EMPTY.merchants}
                />
              </div>

              <div className={inline ? undefined : "p-4"}>
                <fieldset className="grid min-w-0 gap-2 text-sm">
                  <legend className={inline ? "font-medium text-foreground" : "text-muted"}>Tags</legend>
                  {tags.length === 0 ? (
                    <p className="text-sm text-muted">No tags in workspace.</p>
                  ) : (
                    <ul className={inline ? moneyQuickPickGroupCls : "flex flex-wrap gap-2"}>
                      {tags.map((t) => {
                        const checked = selectedTagIds.includes(t.id);
                        return (
                          <li key={t.id}>
                            <label className="cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleTag(t.id)}
                                className="peer sr-only"
                              />
                              <span
                                className={cn(
                                  "peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                                  inline
                                    ? cn(moneyQuickPickChipCls(checked), "h-8 min-w-0 px-3 text-sm")
                                    : cn(
                                        "inline-flex items-center rounded-[var(--radius-sm)] border px-3 py-1.5 text-sm font-medium transition-[background-color,border-color,box-shadow] duration-150 fx-press",
                                        checked
                                          ? "border-accent bg-[color-mix(in_oklab,var(--accent)_14%,transparent)] text-accent"
                                          : "border-border bg-background text-foreground hover:border-foreground/40",
                                      ),
                                )}
                              >
                                {t.name}
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </fieldset>
              </div>

              <div className={inline ? undefined : "p-4"}>
                <Field label="Notes">
                  <Textarea
                    className={inline ? "rounded-[var(--radius-sm)] px-3 py-2 text-sm" : undefined}
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </Field>
              </div>

              {inline ? (
                <Checkbox
                  checked={excludeFromAnalyticsAndBudget}
                  onChange={() => setExcludeFromAnalyticsAndBudget((value) => !value)}
                  ariaLabel="Exclude from Analytics and budget"
                  className="w-full items-center justify-start gap-3 rounded-[var(--radius-sm)] border border-border bg-background px-3 py-2.5 transition-colors hover:bg-muted-surface"
                  markerClassName="shrink-0 rounded-[var(--radius-sm)] peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-foreground"
                >
                  <span className="min-w-0 text-sm">
                    <span className="block font-medium text-foreground">Exclude from Analytics and budget</span>
                    <span className="block text-muted">Still updates account balance. Hidden from analytics charts and budget spend.</span>
                  </span>
                </Checkbox>
              ) : <div className="p-4">
                <div className="flex items-start gap-2">
                  <Checkbox
                    checked={excludeFromAnalyticsAndBudget}
                    onChange={() =>
                      setExcludeFromAnalyticsAndBudget((v) => !v)
                    }
                    ariaLabel="Exclude from Analytics and budget"
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-foreground">
                      Exclude from Analytics and budget
                    </span>
                    <p className="mt-0.5 text-sm text-muted">
                      Still updates account balance. Hidden from analytics charts and
                      budget spend.
                    </p>
                  </div>
                </div>
              </div>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!inline ? <Button
              type="submit"
              size="sm"
              disabled={
                accounts.length === 0 || !accountId || saving || deleting
              }
              aria-busy={saving}
            >
              {saving ? "Saving…" : "Save changes"}
            </Button> : null}
            {isModal || inline ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={saving || deleting}
                onClick={onClose}
              >
                Cancel
              </Button>
            ) : (
              <Link
                href={returnTo}
                className="text-sm font-medium text-muted underline-offset-2 transition-colors duration-150 hover:text-foreground hover:underline"
              >
                Cancel
              </Link>
            )}
            {!inline ? <span aria-live="polite" className="text-sm text-muted">
              Changes update balances and analytics immediately.
            </span> : null}
          </div>

          {!inline ? (
            <div className="rounded-[var(--radius-md)] border border-border bg-surface p-4">
              <h3 className="text-sm font-medium text-foreground">
                Remove this transaction
              </h3>
              <p className="mt-1 text-sm text-muted">
                Permanently deletes this entry and updates account balances. This
                cannot be undone.
              </p>
              <Button
                type="button"
                variant="danger"
                size="sm"
                className="mt-3"
                disabled={saving || deleting}
                aria-busy={deleting}
                onClick={() => void handleDelete()}
              >
                {deleting ? "Deleting…" : "Delete transaction"}
              </Button>
            </div>
          ) : null}
        </form>
      </div>
    </div>
  );
}
