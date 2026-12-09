"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { SettingsSection } from "@/components/settings/settings-section";
import { useWorkspaceCurrency } from "@/components/money-workspace-provider";
import { moneyGraphQLRequest } from "@/lib/gql-client";
import { MONEY_LIST_ACCOUNTS_QUERY } from "@/lib/money-gql-documents";
import { toUserFacingMessage } from "@/lib/user-facing-error";
import { FinanceSettings, FINANCE_ACTION, FINANCE_ROW, FINANCE_ROW_LIST } from "@/components/finance-page-layout";

function ChevronRightIcon() {
  return (
    <svg
      className="size-5 flex-none text-muted"
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden
    >
      <path
        fillRule="evenodd"
        d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

const INSTRUMENT_MANAGEMENT_LINKS = [
  {
    href: "/investments/instruments",
    label: "All instruments & quotes",
    description: "View symbols, contract sizes, and Yahoo quote links",
  },
  {
    href: "/investments/instruments/new",
    label: "Add instrument",
    description: "Add a new stock, crypto pair, commodity, or forex symbol",
  },
] as const;

export function InvestmentWorkspaceSettings() {
  const { defaultCurrency } = useWorkspaceCurrency();

  const [accounts, setAccounts] = useState<
    Array<{ id: string; name: string; type: string; currency: string }>
  >([]);
  const [error, setError] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    try {
      const res = await moneyGraphQLRequest<{
        moneyAccounts: Array<{
          id: string;
          name: string;
          type: string;
          currency: string;
        }>;
      }>(MONEY_LIST_ACCOUNTS_QUERY);
      setAccounts(res.moneyAccounts || []);
    } catch (e: unknown) {
      setError(toUserFacingMessage(e, "Failed to load investment settings"));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        if (!cancelled) {
          await loadAccounts();
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [loadAccounts]);

  const investmentAccounts = accounts.filter((a) => a.type === "investment");

  return (
    <FinanceSettings>
      {error ? <Alert variant="error" title="Unable to load accounts" description={error} /> : null}
      <SettingsSection
        id="investment-settings-instruments"
        title="Instruments & symbols"
        description="Manage symbols, contract sizes, profit/loss categories, and Yahoo quote links."
      >
        <ul
          role="list"
          className={FINANCE_ROW_LIST}
          aria-label="Instruments management"
        >
          {INSTRUMENT_MANAGEMENT_LINKS.map(({ href, label, description }) => (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                className={`${FINANCE_ROW} text-sm font-medium hover:text-accent`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-foreground">{label}</div>
                  <div className="text-xs font-normal text-muted">{description}</div>
                </div>
                <ChevronRightIcon />
              </Link>
            </li>
          ))}
        </ul>
      </SettingsSection>
      <SettingsSection
        id="investment-settings-ledger"
        title="Cash & ledger accounts"
        description="Realized gains and losses post into Money investment accounts."
      >
        <div className="min-w-0">
          <div className="space-y-4">
            <div>
              <span className="text-sm text-muted">
                Default currency
              </span>
              <p className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
                {defaultCurrency || "USD"}
              </p>
            </div>

            <div>
              <span className="text-sm text-muted">
                Active investment accounts ({investmentAccounts.length})
              </span>
              {investmentAccounts.length > 0 ? (
                <ul className={FINANCE_ROW_LIST}>
                  {investmentAccounts.map((acc) => (
                    <li
                      key={acc.id}
                      className={`${FINANCE_ROW} text-sm`}
                    >
                      <span className="font-medium text-foreground">{acc.name}</span>
                      <span className="text-muted tabular-nums">{acc.currency}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-muted">
                  No specialized investment accounts found. You can add one in{" "}
                  <Link
                    href="/money/settings/accounts"
                    className="text-primary underline underline-offset-2 hover:opacity-80"
                  >
                    Money Accounts settings
                  </Link>
                  .
                </p>
              )}
            </div>
          </div>
        </div>
      </SettingsSection>
      <SettingsSection
        id="investment-settings-import-export"
        title="Import / Export"
        description="Statement import and CSV export for instruments and trade journal. Quote cache is never exported."
      >
        <div
          className={`${FINANCE_ROW} text-sm`}
          aria-label="Investment export all and import all"
        >
          <span className="font-medium text-foreground">All data</span>
          <span className="flex flex-wrap gap-3">
            <a
              href="/api/investment/export/all"
              className={FINANCE_ACTION}
            >
              Export all
            </a>
          </span>
        </div>
        <ul
          role="list"
          className={`${FINANCE_ROW_LIST} text-sm`}
          aria-label="Investment import and export"
        >
          <li className={FINANCE_ROW}>
            <span className="font-medium text-foreground">Statement import</span>
            <Link
              href="/investments/import"
              className={FINANCE_ACTION}
            >
              Import statement
            </Link>
          </li>
          <li className={FINANCE_ROW}>
            <span className="font-medium text-foreground">Instruments</span>
            <a
              href="/api/investment/export/instruments"
              className={FINANCE_ACTION}
            >
              Export CSV
            </a>
          </li>
          <li className={FINANCE_ROW}>
            <span className="font-medium text-foreground">Trade journal</span>
            <a
              href="/api/investment/export/trade-journal"
              className={FINANCE_ACTION}
            >
              Export CSV
            </a>
          </li>
        </ul>
      </SettingsSection>
    </FinanceSettings>
  );
}
