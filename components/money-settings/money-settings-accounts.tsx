"use client";

import { MONEY_RECORD_SURFACE, MONEY_RECORD_LIST, MONEY_RECORD_ROW, MONEY_RECORD_HOVER } from "@/lib/money-record-styles";

import { presentClientError, toUserFacingMessage } from "@/lib/user-facing-error";
import { MoneyAccountsSkeleton } from "@/components/money-settings/money-settings-page-skeleton";
import { MoneySettingsTransferActions } from "@/components/money-settings/money-settings-transfer-actions";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNotify } from "@/components/notification-provider";
import { useWorkspaceCurrency } from "@/components/money-workspace-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MoneyChipSelect } from "@/components/money-chip-select";
import {
  formatCompactMinor,
  formatMinor,
  minorToMajorInput,
  parseMajorToMinor,
} from "@/lib/format-money";
import { moneyGraphQLRequest } from "@/lib/gql-client";
import {
  MONEY_ACCOUNT_ARCHIVE_MUTATION,
  MONEY_ACCOUNT_CREATE_MUTATION,
  MONEY_ACCOUNT_UPDATE_MUTATION,
  MONEY_LIST_ACCOUNTS_QUERY,
} from "@/lib/money-gql-documents";
import {
  SettingsSection,
} from "@/components/settings/settings-section";
import { MONEY_CONTENT_PAGE } from "@/lib/money-content-layout";
import { moneyBootstrapQueryOptions } from "@/lib/money-query-options";

const ACCOUNT_TYPES = [
  "checking",
  "savings",
  "cash",
  "credit",
  "loan",
  "investment",
  "other",
] as const;

type Account = {
  id: string;
  name: string;
  currency: string;
  type: string;
  balanceMinor: number;
  archived: boolean;
  systemKey?: string | null;
};

export function MoneySettingsAccountsSection() {
  const notify = useNotify();
  const { workspaceId, defaultCurrency, workspaceReady, needsCurrencySetup } = useWorkspaceCurrency();
  const { data: bootstrap } = useQuery(moneyBootstrapQueryOptions());
  const [accountRefresh, setAccountRefresh] = useState<{ workspaceId: string; rows: Account[] }>();
  const [newAccount, setNewAccount] = useState("");
  const [newAccountType, setNewAccountType] =
    useState<(typeof ACCOUNT_TYPES)[number]>("checking");
  const [newAccountBalanceMajor, setNewAccountBalanceMajor] = useState("");
  const [newBalanceError, setNewBalanceError] = useState<string | undefined>();
  const [bootstrapErr, setBootstrapErr] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState<(typeof ACCOUNT_TYPES)[number]>("checking");
  const [editBalanceMajor, setEditBalanceMajor] = useState("");
  const [editOpeningBalance, setEditOpeningBalance] = useState<{ minor: number; currency: string } | null>(null);
  const [editBalanceError, setEditBalanceError] = useState<string | undefined>();

  const loadAccounts = useCallback(async () => {
    if (!workspaceId) return;
    const { moneyAccounts } = await moneyGraphQLRequest<{ moneyAccounts: Account[] }>(
      MONEY_LIST_ACCOUNTS_QUERY,
    );
    setAccountRefresh({ workspaceId, rows: moneyAccounts });
  }, [workspaceId]);

  const accounts = accountRefresh?.workspaceId === workspaceId ? accountRefresh.rows : bootstrap?.accounts;
  const visibleAccounts = useMemo(
    () => accounts?.filter((a) => !a.archived) ?? [],
    [accounts],
  );

  useEffect(() => {
    if (!workspaceReady) return;
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        try {
          await loadAccounts();
        } catch (e: unknown) {
          if (!cancelled) {
            setBootstrapErr(presentClientError("money-settings-accounts", e));
          }
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [loadAccounts, workspaceReady]);

  function startEdit(a: Account) {
    setEditingId(a.id);
    setEditName(a.name);
    setEditType(a.type as (typeof ACCOUNT_TYPES)[number]);
    setEditBalanceMajor(minorToMajorInput(a.balanceMinor, a.currency));
    setEditOpeningBalance({ minor: a.balanceMinor, currency: a.currency });
    setEditBalanceError(undefined);
  }

  function cancelEdit() {
    setEditingId(null);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId || !editName.trim() || !editOpeningBalance) return;
    const balanceMinor = parseMajorToMinor(editBalanceMajor, editOpeningBalance.currency);
    if (balanceMinor === null) {
      setEditBalanceError("Enter a valid balance.");
      return;
    }
    try {
      await moneyGraphQLRequest(MONEY_ACCOUNT_UPDATE_MUTATION, {
        id: editingId,
        input: {
          name: editName.trim(),
          type: editType,
          ...(balanceMinor === editOpeningBalance.minor ? {} : {
            balanceMinor, expectedBalanceMinor: editOpeningBalance.minor,
          }),
        },
      });
      setEditingId(null);
      await loadAccounts();
      notify.success("Settings updated", "Account saved.");
    } catch (err: unknown) {
      notify.error(
        "Couldn’t save settings",
        toUserFacingMessage(err, "Something went wrong"),
      );
    }
  }

  async function removeAccount(id: string, name: string) {
    if (
      !window.confirm(
        `Remove account “${name}”? It will be archived and hidden from this list.`,
      )
    ) {
      return;
    }
    try {
      await moneyGraphQLRequest(MONEY_ACCOUNT_ARCHIVE_MUTATION, { id });
      if (editingId === id) setEditingId(null);
      await loadAccounts();
      notify.success("Settings updated", "Account removed.");
    } catch (err: unknown) {
      notify.error(
        "Couldn’t remove account",
        toUserFacingMessage(err, "Something went wrong"),
      );
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!workspaceReady || needsCurrencySetup || !newAccount.trim()) return;
    const balanceMinor = newAccountBalanceMajor.trim() === "" ? 0 : parseMajorToMinor(newAccountBalanceMajor, defaultCurrency);
    if (balanceMinor === null) {
      setNewBalanceError("Enter a valid balance.");
      return;
    }
    try {
      await moneyGraphQLRequest(MONEY_ACCOUNT_CREATE_MUTATION, {
        input: {
          name: newAccount.trim(),
          type: newAccountType,
          balanceMinor,
        },
      });
      setNewAccount("");
      setNewAccountType("checking");
      setNewAccountBalanceMajor("");
      await loadAccounts();
      notify.success("Settings updated", "Account added.");
    } catch (err: unknown) {
      notify.error(
        "Couldn’t save settings",
        toUserFacingMessage(err, "Something went wrong"),
      );
    }
  }

  if (!workspaceReady) return <MoneyAccountsSkeleton />;

  return (
    <div className={`${MONEY_CONTENT_PAGE} fx-fade-in`}>
      {bootstrapErr ? (
        <Alert
          variant="error"
          title="Unable to load"
          description={bootstrapErr}
          className="mb-8"
        />
      ) : null}
      <SettingsSection variant="money"
        id="money-settings-accounts-page"
        title="Accounts"
        description="Bank, cash, and credit accounts used when you add transactions."
      >
        <MoneySettingsTransferActions
          importHref="/money/import/accounts"
          exportHref="/api/money/export/accounts"
        />

        {visibleAccounts.length > 0 ? (
          <>
            <h3 className="text-sm font-medium text-foreground">Existing accounts</h3>
            <ul className={`mt-3 text-sm ${MONEY_RECORD_SURFACE} ${MONEY_RECORD_LIST}`}>
              {visibleAccounts.map((a) => (
                <li key={a.id} className={`${MONEY_RECORD_ROW} ${MONEY_RECORD_HOVER}`}>
                  {editingId === a.id ? (
                    <form className="flex flex-col gap-3" onSubmit={saveEdit}>
                      <Field label="Name" required>
                        <Input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          required
                        />
                      </Field>
                      <Field group label="Type">
                        <MoneyChipSelect
                          value={editType}
                          onSelect={(choice) =>
                            setEditType(choice as (typeof ACCOUNT_TYPES)[number])
                          }
                          disabled={Boolean(a.systemKey)}
                          aria-label="Type"
                          items={[
                            ...ACCOUNT_TYPES.map((t) => ({ id: t, label: t })),
                          ]}
                        />
                      </Field>
                      <Field label="Balance" hint="Change this amount to record an adjustment." error={editBalanceError}>
                        <Input
                          inputMode="decimal"
                          value={editBalanceMajor}
                          aria-invalid={Boolean(editBalanceError)}
                          onChange={(e) => {
                            setEditBalanceMajor(e.target.value);
                            setEditBalanceError(undefined);
                          }}
                        />
                      </Field>
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" variant="primary" size="sm">
                          Save
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={cancelEdit}>
                          Cancel
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-foreground">{a.name}</p>
                        <p className="mt-0.5 text-sm text-muted">
                          {a.type} · {a.currency} ·{" "}
                          <span title={formatMinor(a.balanceMinor, a.currency)} className="tabular-nums">
                            {formatCompactMinor(a.balanceMinor, a.currency)}
                          </span>
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => startEdit(a)}
                        >
                          Edit
                        </Button>
                        {!a.systemKey ? (
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            onClick={() => void removeAccount(a.id, a.name)}
                          >
                            Remove
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-8 border-t border-border pt-8">
              <h3 className="text-sm font-medium text-foreground">Add account</h3>
              <form id="add-account" className="mt-3 flex max-w-xl flex-col gap-3" onSubmit={onSubmit}>
                <Field label="Name" required>
                  <Input
                    placeholder="Checking"
                    value={newAccount}
                    onChange={(e) => setNewAccount(e.target.value)}
                    required
                  />
                </Field>
                <Field group label="Type">
                  <MoneyChipSelect
                    value={newAccountType}
                    onSelect={(choice) =>
                      setNewAccountType(choice as (typeof ACCOUNT_TYPES)[number])
                    }
                    aria-label="Type"
                    items={[
                      ...ACCOUNT_TYPES.map((t) => ({ id: t, label: t })),
                    ]}
                  />
                </Field>
                <Field label="Opening balance" hint="Leave empty for 0." error={newBalanceError}>
                  <Input
                    inputMode="decimal"
                    placeholder={defaultCurrency === "VND" ? "0" : "0.00"}
                    value={newAccountBalanceMajor}
                    aria-invalid={Boolean(newBalanceError)}
                    onChange={(e) => {
                      setNewAccountBalanceMajor(e.target.value);
                      setNewBalanceError(undefined);
                    }}
                  />
                </Field>
                <Button type="submit" variant="primary" className="self-start">
                  Add account
                </Button>
              </form>
            </div>
          </>
        ) : (
          <form className="flex max-w-xl flex-col gap-3" onSubmit={onSubmit}>
            <Field label="Name" required>
              <Input
                placeholder="Checking"
                value={newAccount}
                onChange={(e) => setNewAccount(e.target.value)}
                required
              />
            </Field>
            <Field group label="Type">
              <MoneyChipSelect
                value={newAccountType}
                onSelect={(choice) =>
                  setNewAccountType(choice as (typeof ACCOUNT_TYPES)[number])
                }
                aria-label="Type"
                items={[
                  ...ACCOUNT_TYPES.map((t) => ({ id: t, label: t })),
                ]}
              />
            </Field>
            <Field label="Opening balance" hint="Leave empty for 0." error={newBalanceError}>
              <Input
                inputMode="decimal"
                placeholder={defaultCurrency === "VND" ? "0" : "0.00"}
                value={newAccountBalanceMajor}
                aria-invalid={Boolean(newBalanceError)}
                    onChange={(e) => {
                      setNewAccountBalanceMajor(e.target.value);
                      setNewBalanceError(undefined);
                    }}
              />
            </Field>
            <Button type="submit" variant="primary" className="self-start">
              Add account
            </Button>
          </form>
        )}
      </SettingsSection>
    </div>
  );
}
