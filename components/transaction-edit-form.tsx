"use client";

import { presentClientError, queryErrorMessage } from "@/lib/user-facing-error";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { MoneyRowPicker } from "@/components/money-row-picker";
import { joinDateTimeLocal, splitDateTimeLocal } from "@/components/money-date-quick-pick";
import { useWorkspaceCurrency } from "@/components/money-workspace-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { MoneyQuickAddSkeleton } from "@/components/money-analytics-skeleton";
import { MoneyNLInputBar } from "@/components/money-nl-input-bar";
import { parseTransactionNL } from "@/lib/money-nl-parser";
import { MoneyTransactionMoreFields } from "@/components/money-transaction-more-fields";
import { cn } from "@/lib/cn";
import { MONEY_COLD_FORM_EMPTY } from "@/lib/money-cold-path-copy";
import {
  moneyQuickPickChipCls,
  moneyQuickPickGroupCls,
} from "@/lib/money-quick-pick-chip-cls";
import { moneyCategoryById } from "@/lib/money-category-ui";
import {
  formatMinor,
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
  invalidateMoneyTransactionQueries,
  moneyFormLookupsQueryOptions,
  moneyTransactionQueryOptions,
  type MoneyTransactionDetail,
} from "@/lib/money-query-options";

type TxPayload = MoneyTransactionDetail;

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
  onDelete,
  onSaved,
}: {
  transactionId: string;
  returnTo?: string | null;
  variant?: "page" | "modal" | "inline";
  onClose?: () => void;
  onDelete?: () => void;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const returnTo = resolveTransactionEditReturnTo(returnToProp ?? null);
  const inline = variant === "inline";
  const isModal = variant === "modal";
  const formRef = useRef<HTMLFormElement>(null);
  const writeLock = useRef(false);
  const [moreOpen, setMoreOpen] = useState(false);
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
    setMoreOpen(false);
    setErr(null);
    setAccountId(loaded.kind === "transfer" ? loaded.fromAccountId ?? "" : loaded.accountId);
    setKind(loaded.kind);
    setAmountMajor(minorToMajorInput(loaded.amountMinor, defaultCurrency));
    setOccurredAt(isoToDatetimeLocal(loaded.occurredAt));
    setCategoryId(loaded.categoryId ?? "");
    setMerchantId(loaded.merchantId ?? "");
    setNotes(loaded.notes ?? "");
    setExcludeFromAnalyticsAndBudget(loaded.excludeFromAnalyticsAndBudget);
    setSelectedTagIds([...loaded.tagIds]);
    setToAccountId(loaded.toAccountId ?? "");
  } else if (
    hydratedId !== null &&
    transactionId !== hydratedId &&
    !loaded
  ) {
    setHydratedId(null);
  }

  const allCategoriesById = useMemo(() => moneyCategoryById(categories), [categories]);
  const merchantQuickItems = useMemo(
    () =>
      merchants.map((m) => ({
        id: m.id,
        label: m.name,
        usageCount: m.usageCount,
      })),
    [merchants],
  );
  const selectedMerchantName = merchantQuickItems.find((item) => item.id === merchantId)?.label ?? "No merchant";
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
    return "";
  }, [kind, toAccountId, accountId, toAccountOptions]);

  const [prevKind, setPrevKind] = useState(kind);
  if (kind !== prevKind) {
    setPrevKind(kind);
    if (categoryId && (kind === "transfer" || allCategoriesById.get(categoryId)?.kind !== kind)) {
      setCategoryId("");
    }
  }

  const toggleTag = (id: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const finishSuccess = async () => {
    await invalidateMoneyTransactionQueries(queryClient, { includeInvestmentJournal: true });
    onSaved?.();
    if (isModal || inline) {
      onClose?.();
    } else {
      router.push(returnTo);
    }
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (writeLock.current || !loaded || loaded.needsReview) return;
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
    if (writeLock.current || !loaded || loaded.needsReview) return;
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
    return <MoneyQuickAddSkeleton editing showDelete={Boolean(onDelete)} />;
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

  if (loaded.needsReview) {
    return <Alert
      variant="warning"
      title="Transaction needs review"
      description={loaded.kind === "transfer"
        ? "The transfer accounts cannot be confirmed. Review the original records before editing this transfer."
        : "The original balance change cannot be confirmed. Review the investment records before editing this transaction."}
    />;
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
        <form ref={formRef} className="grid min-w-0 gap-6" onSubmit={onSubmit}>
          <MoneyNLInputBar
            pickerAppearance="filter"
            alwaysSearchAccounts
            emptyCategoryLabel="No category"
            hideInput
            value=""
            onChange={() => {}}
            parsed={parseTransactionNL("", { accounts: [], categories: [], currency: defaultCurrency })}
            kind={kind}
            onSelectKind={(value) => {
              if (value !== "investment" && value !== "loan" && (value === "transfer") === (loaded.kind === "transfer")) setKind(value);
            }}
            amountMajor={amountMajor}
            onChangeAmount={setAmountMajor}
            currency={defaultCurrency}
            categoryLabel={allCategoriesById.get(categoryId)?.name ?? ""}
            accountLabel={accounts.find((account) => account.id === accountId)?.name ?? ""}
            dateLabel={splitDateTimeLocal(occurredAt).date}
            categories={categories.map((category) => ({
              id: category.id,
              kind: category.kind,
              name: category.name,
              parentName: category.parentId ? allCategoriesById.get(category.parentId)?.name : undefined,
              usageCount: category.usageCount,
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
            moreOpen={moreOpen}
            onMoreOpenChange={setMoreOpen}
            moreDetails={
              <MoneyTransactionMoreFields
                merchantPicker={{
                  trigger: selectedMerchantName,
                  triggerLabel: `Merchant: ${selectedMerchantName}`,
                  selectedId: merchantId,
                  onSelect: setMerchantId,
                  rows: [{ id: "", label: "No merchant" }, ...merchantQuickItems],
                  emptyMessage: MONEY_COLD_FORM_EMPTY.merchants,
                }}
                tags={
                  <fieldset className="grid min-w-0 gap-2">
                    <legend className="mb-2 text-sm font-medium text-foreground">Tags</legend>
                    {tags.length === 0 ? (
                      <p className="text-sm text-muted">No tags in workspace.</p>
                    ) : (
                      <ul className={moneyQuickPickGroupCls}>
                        {tags.map((tag) => {
                          const checked = selectedTagIds.includes(tag.id);
                          return (
                            <li key={tag.id}>
                              <label className="cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleTag(tag.id)}
                                  className="peer sr-only"
                                />
                                <span className={cn(
                                  moneyQuickPickChipCls(checked),
                                  "h-8 min-w-0 px-3 text-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                                )}>
                                  {tag.name}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </fieldset>
                }
                notes={notes}
                onNotesChange={setNotes}
                excluded={excludeFromAnalyticsAndBudget}
                onExcludedChange={setExcludeFromAnalyticsAndBudget}
              />
            }
            submitting={saving}
            submitDisabled={accounts.length === 0 || !accountId || saving || deleting}
            submitLabel="Save changes"
            busyLabel="Saving…"
          />
          {kind === "transfer" ? (
            <Field group label="To account" required>
              <MoneyRowPicker
                kind="account"
                label="To account"
                triggerLabel={`To account: ${accounts.find((account) => account.id === effectiveToAccountId)?.name ?? "Pick an account"}`}
                appearance="filter"
                selectedId={effectiveToAccountId}
                onSelect={setToAccountId}
                alwaysSearch
                emptyMessage="Add another account to create transfers."
                rows={toAccountOptions.map((account) => ({
                  id: account.id,
                  label: account.name,
                  group: account.type,
                  detail: formatMinor(account.balanceMinor, account.currency),
                }))}
              />
            </Field>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            {onDelete ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={saving || deleting}
                onClick={onDelete}
              >
                Delete
              </Button>
            ) : null}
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
