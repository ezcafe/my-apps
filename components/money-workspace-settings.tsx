"use client";

import { presentClientError, toUserFacingMessage } from "@/lib/user-facing-error";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNotify } from "@/components/notification-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { moneyGraphQLRequest } from "@/lib/gql-client";
import {
  MONEY_BOOTSTRAP_QUERY,
  MONEY_WORKSPACE_CLONE_MUTATION,
} from "@/lib/money-gql-documents";
import type { MoneyWorkspaceBootstrapData } from "@/lib/money-workspace-bootstrap-data";
import {
  MONEY_OPTIONAL_SECTION_TAB_KEYS,
  MONEY_OPTIONAL_SECTION_TAB_LABELS,
  useMoneySectionTabVisibility,
} from "@/lib/money-section-tab-visibility";
import { SettingsSection } from "@/components/settings/settings-section";
import { useWorkspaceCurrency } from "@/components/money-workspace-provider";
import { SettingsPageLayout } from "@/components/settings/settings-page-layout";
import {
  MONEY_SETTINGS_CATEGORIES,
  type MoneySettingsCategoryId,
} from "@/components/settings/settings-types";
import { moneyImportSectionTitle } from "@/lib/money-import-kinds";
import {
  DEFAULT_MONEY_2036_PREFS,
  readMoney2036Prefs,
  writeMoney2036Prefs,
  type Money2036Prefs,
} from "@/lib/money-2036-prefs";

type WorkspaceRow = {
  id: string;
  name: string;
  kind: "personal" | "shared";
  ownedByUserSub: string | null;
  defaultCurrency: string | null;
  role: "owner" | "member";
  isDefault: boolean;
};

const LEDGER_STRUCTURE_LINKS = [
  { href: "/money/settings/accounts", label: "Accounts" },
  { href: "/money/settings/categories", label: "Categories" },
  { href: "/money/settings/merchants", label: "Merchants" },
  { href: "/money/settings/tags", label: "Tags" },
] as const;

const AUTOMATION_LINKS = [
  { href: "/money/settings/budgets", label: "Budgets" },
  { href: "/money/settings/rules", label: "Rules" },
  { href: "/money/settings/recurrence", label: "Recurrence" },
] as const;

const LEDGER_MANAGEMENT_LINKS = [
  ...LEDGER_STRUCTURE_LINKS,
  ...AUTOMATION_LINKS,
  { href: "/money/import", label: "CSV Import" },
] as const;

function LedgerLinkChevron() {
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

export function MoneyWorkspaceSettings({
  variant = "page",
}: {
  variant?: "page" | "stream";
} = {}) {
  const notify = useNotify();
  const { refreshWorkspaceCurrency, defaultCurrency } = useWorkspaceCurrency();
  const { visibility, setVisible } = useMoneySectionTabVisibility();
  const [prefs2036, setPrefs2036] = useState<Money2036Prefs>(
    DEFAULT_MONEY_2036_PREFS,
  );

  useEffect(() => {
    setPrefs2036(readMoney2036Prefs());
  }, []);

  const updatePrefs2036 = useCallback((patch: Partial<Money2036Prefs>) => {
    setPrefs2036((prev) => {
      const next = writeMoney2036Prefs({ ...prev, ...patch });
      return next;
    });
  }, []);

  const [workspaceList, setWorkspaceList] = useState<WorkspaceRow[]>([]);
  const [moneyWorkspaceId, setMoneyWorkspaceId] = useState("");
  const [cloneTargetId, setCloneTargetId] = useState("");
  const [bootstrapErr, setBootstrapErr] = useState<string | null>(null);
  const [streamActionsOpen, setStreamActionsOpen] = useState(false);
  const [streamSearch, setStreamSearch] = useState("");

  const refreshMoneyWorkspaceContext = useCallback(async () => {
    const res = await moneyGraphQLRequest<{ moneyBootstrap: MoneyWorkspaceBootstrapData }>(
      MONEY_BOOTSTRAP_QUERY,
    );
    const boot = res.moneyBootstrap;
    setMoneyWorkspaceId(boot.workspaceId);
    setWorkspaceList(boot.workspaces);
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        try {
          await refreshMoneyWorkspaceContext();
        } catch (e: unknown) {
          if (!cancelled) {
            setBootstrapErr(presentClientError("money-workspace-settings", e));
          }
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [refreshMoneyWorkspaceContext]);

  const activeWorkspace = workspaceList.find((w) => w.id === moneyWorkspaceId);
  const canClone =
    workspaceList.length > 1 &&
    workspaceList.find((w) => w.id === moneyWorkspaceId)?.role === "owner";

  const categories = useMemo(() => {
    if (!canClone) {
      return MONEY_SETTINGS_CATEGORIES.filter((c) => c.id !== "clone");
    }
    return MONEY_SETTINGS_CATEGORIES;
  }, [canClone]);

  if (variant === "stream") {
    const q = streamSearch.trim().toLowerCase();
    const matchesQ = (text: string) => !q || text.toLowerCase().includes(q);
    const filteredLedgerLinks = LEDGER_STRUCTURE_LINKS.filter((l) =>
      matchesQ(l.label),
    );
    const filteredAutomationLinks = AUTOMATION_LINKS.filter((l) =>
      matchesQ(l.label),
    );
    const filteredMenuKeys = MONEY_OPTIONAL_SECTION_TAB_KEYS.filter((k) =>
      matchesQ(MONEY_OPTIONAL_SECTION_TAB_LABELS[k]),
    );
    const filteredImportEntries = (
      Object.entries(moneyImportSectionTitle) as [
        keyof typeof moneyImportSectionTitle,
        string,
      ][]
    ).filter(([, label]) => matchesQ(label));

    return (
      <div className="space-y-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={streamActionsOpen}
              onClick={() => setStreamActionsOpen((o) => !o)}
              className="fx-press inline-flex min-h-9 items-center gap-2 rounded-[var(--radius-sm)] border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-muted-surface focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Filters &amp; actions</span>
              {q ? (
                <span className="rounded-[var(--radius-sm)] bg-accent/15 px-1.5 py-0.5 text-sm font-medium text-accent tabular-nums">
                  1
                </span>
              ) : null}
            </button>
          </div>

          {streamActionsOpen ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border bg-surface p-4">
              <div className="min-w-[min(100%,14rem)] flex-1">
                <Input
                  type="search"
                  value={streamSearch}
                  onChange={(e) => setStreamSearch(e.target.value)}
                  placeholder="Search settings…"
                  aria-label="Search settings"
                  className="h-9 rounded-[var(--radius-sm)] px-3 py-1.5 text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/money/import/all"
                  className="fx-press inline-flex min-h-9 items-center rounded-[var(--radius-sm)] border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted-surface"
                >
                  Import all
                </Link>
                <a
                  href="/api/money/export/all"
                  download
                  className="fx-press inline-flex min-h-9 items-center rounded-[var(--radius-sm)] border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted-surface"
                >
                  Export all
                </a>
              </div>
            </div>
          ) : null}
        </div>

        {bootstrapErr ? (
          <Alert
            variant="error"
            title="Unable to load"
            description={bootstrapErr}
          />
        ) : null}

        <div
          aria-label="Money settings"
          className="divide-y divide-border overflow-clip rounded-[var(--radius-md)] border border-border bg-surface"
        >
          {/* 1. Ledger & Structure */}
          {filteredLedgerLinks.length > 0 ? (
            <section aria-label="Ledger and structure">
              <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface/95 px-4 py-2 text-sm font-medium backdrop-blur-sm">
                <span className="text-muted">Ledger &amp; Structure</span>
              </header>
              <ul className="divide-y divide-border">
                {filteredLedgerLinks.map(({ href, label }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="fx-press flex items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-background"
                    >
                      <span>{label}</span>
                      <LedgerLinkChevron />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* 2. Automation & Rules */}
          <section aria-label="Automation and rules">
            <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface/95 px-4 py-2 text-sm font-medium backdrop-blur-sm">
              <span className="text-muted">Automation &amp; Rules</span>
            </header>
            <div className="divide-y divide-border">
              {filteredAutomationLinks.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className="fx-press flex items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-background"
                >
                  <span>{label}</span>
                  <LedgerLinkChevron />
                </Link>
              ))}
              {matchesQ("Auto-sweep surplus") ? (
                <div
                  role="switch"
                  aria-checked={prefs2036.autoSweepSurplus}
                  aria-label="Auto-sweep surplus"
                  tabIndex={0}
                  onClick={() =>
                    updatePrefs2036({
                      autoSweepSurplus: !prefs2036.autoSweepSurplus,
                    })
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      updatePrefs2036({
                        autoSweepSurplus: !prefs2036.autoSweepSurplus,
                      });
                    }
                  }}
                  className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-background"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      Auto-sweep surplus
                    </p>
                    <p className="text-sm text-muted">
                      Route end-of-month surplus above guardrail into savings.
                    </p>
                  </div>
                  <span className="pointer-events-none shrink-0">
                    <Checkbox
                      checked={prefs2036.autoSweepSurplus}
                      onChange={() => {}}
                      ariaLabel="Auto-sweep surplus"
                    />
                  </span>
                </div>
              ) : null}
              {matchesQ("Round-up to debt") ? (
                <div
                  role="switch"
                  aria-checked={prefs2036.roundUpToDebt}
                  aria-label="Round-up to debt"
                  tabIndex={0}
                  onClick={() =>
                    updatePrefs2036({
                      roundUpToDebt: !prefs2036.roundUpToDebt,
                    })
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      updatePrefs2036({
                        roundUpToDebt: !prefs2036.roundUpToDebt,
                      });
                    }
                  }}
                  className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-background"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      Round-up to debt
                    </p>
                    <p className="text-sm text-muted">
                      Round card purchases to accelerate debt velocity.
                    </p>
                  </div>
                  <span className="pointer-events-none shrink-0">
                    <Checkbox
                      checked={prefs2036.roundUpToDebt}
                      onChange={() => {}}
                      ariaLabel="Round-up to debt"
                    />
                  </span>
                </div>
              ) : null}
              {matchesQ("Anomaly alert threshold") ? (
                <div className="space-y-2 px-4 py-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm font-medium text-foreground">
                      Anomaly alert threshold
                    </span>
                    <span className="font-mono text-sm font-medium tabular-nums text-accent">
                      +{prefs2036.anomalyAlertThresholdPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    step={5}
                    value={prefs2036.anomalyAlertThresholdPct}
                    onChange={(e) =>
                      updatePrefs2036({
                        anomalyAlertThresholdPct: Number(e.target.value),
                      })
                    }
                    aria-label="Anomaly alert threshold"
                    className="w-full accent-[var(--accent)]"
                  />
                </div>
              ) : null}
            </div>
          </section>

          {/* 3. Workspace & Navigation */}
          <section aria-label="Workspace and navigation">
            <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface/95 px-4 py-2 text-sm font-medium backdrop-blur-sm">
              <span className="text-muted">Workspace &amp; Navigation</span>
              {activeWorkspace ? (
                <span className="tabular-nums text-foreground">
                  {activeWorkspace.name}
                  {defaultCurrency ? ` · ${defaultCurrency}` : ""}
                </span>
              ) : null}
            </header>
            <ul className="divide-y divide-border">
              {filteredMenuKeys.map((key) => {
                const label = MONEY_OPTIONAL_SECTION_TAB_LABELS[key];
                const checked = visibility[key];
                return (
                  <li key={key}>
                    <div
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={`Show ${label} in Money menu`}
                      tabIndex={0}
                      onClick={() => setVisible(key, !checked)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setVisible(key, !checked);
                        }
                      }}
                      className="flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-background"
                    >
                      <span className="pointer-events-none shrink-0">
                        <Checkbox
                          checked={checked}
                          onChange={() => {}}
                          ariaLabel={`Show ${label} in Money menu`}
                        />
                      </span>
                      <span className="min-w-0 flex-1 text-sm font-medium text-foreground">
                        Show {label} in menu
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
            {canClone && matchesQ("Clone Money structure") ? (
              <form
                className="grid w-full gap-3 border-t border-border px-4 py-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    if (!cloneTargetId) throw new Error("Pick a target workspace");
                    await moneyGraphQLRequest(MONEY_WORKSPACE_CLONE_MUTATION, {
                      targetWorkspaceId: cloneTargetId,
                    });
                    setCloneTargetId("");
                    await refreshWorkspaceCurrency();
                    await refreshMoneyWorkspaceContext();
                    notify.success(
                      "Settings updated",
                      "Money structure cloned into the target workspace.",
                    );
                  } catch (err: unknown) {
                    notify.error(
                      "Couldn’t clone workspace",
                      toUserFacingMessage(err, "Something went wrong"),
                    );
                  }
                }}
              >
                <Field label="Clone structure into workspace">
                  <Select
                    value={cloneTargetId}
                    onChange={(e) => setCloneTargetId(e.target.value)}
                    className="h-9 text-sm"
                  >
                    <option value="">Select workspace…</option>
                    {workspaceList
                      .filter(
                        (w) => w.role === "owner" && w.id !== moneyWorkspaceId,
                      )
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                  </Select>
                </Field>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="w-fit min-h-9"
                  disabled={
                    !cloneTargetId ||
                    workspaceList.filter(
                      (w) => w.role === "owner" && w.id !== moneyWorkspaceId,
                    ).length === 0
                  }
                >
                  Clone now
                </Button>
              </form>
            ) : null}
          </section>

          {/* 4. Data Import & Export */}
          <section aria-label="Data import and export">
            <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface/95 px-4 py-2 text-sm font-medium backdrop-blur-sm">
              <span className="text-muted">Data Import &amp; Export</span>
              <span className="flex items-center gap-3">
                <Link
                  href="/money/import/all"
                  className="text-accent underline-offset-2 hover:underline"
                >
                  Import all
                </Link>
                <a
                  href="/api/money/export/all"
                  download
                  className="text-accent underline-offset-2 hover:underline"
                >
                  Export all
                </a>
              </span>
            </header>
            <ul className="divide-y divide-border text-sm">
              {matchesQ("CSV Import") ? (
                <li>
                  <Link
                    href="/money/import"
                    className="fx-press flex items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-background"
                  >
                    <span>CSV Import Wizard</span>
                    <LedgerLinkChevron />
                  </Link>
                </li>
              ) : null}
              {filteredImportEntries.map(([kind, label]) => (
                <li
                  key={kind}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                >
                  <span className="font-medium text-foreground">{label}</span>
                  <span className="flex flex-wrap gap-3">
                    <Link
                      href={`/money/import/${kind}`}
                      className="font-medium text-accent underline-offset-2 hover:underline"
                    >
                      Import
                    </Link>
                    <a
                      href={`/api/money/export/${kind}`}
                      className="font-medium text-accent underline-offset-2 hover:underline"
                    >
                      Export
                    </a>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    );
  }

  return (
    <SettingsPageLayout<MoneySettingsCategoryId>
      categories={categories}
      idPrefix="money-settings"
      searchPlaceholder="Search Money settings (e.g. accounts, categories, rules, budgets)…"
      topAlert={
        bootstrapErr ? (
          <Alert
            variant="error"
            title="Unable to load"
            description={bootstrapErr}
          />
        ) : null
      }
      headerExtra={
        activeWorkspace ? (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <span>Workspace:</span>
            <span className="rounded-[var(--radius-sm)] border border-border bg-surface px-2 py-0.5 font-medium text-foreground">
              {activeWorkspace.name}
            </span>
            {defaultCurrency ? (
              <>
                <span>·</span>
                <span className="rounded-[var(--radius-sm)] border border-border bg-surface px-2 py-0.5 font-mono text-foreground">
                  {defaultCurrency}
                </span>
              </>
            ) : null}
          </div>
        ) : null
      }
      sections={{
        ledger: (
          <div className="space-y-6">
            <SettingsSection
              id="money-settings-autonomous"
              title="Autonomous Rules & Preferences"
              description="Local preview controls for surplus routing, round-ups, and anomaly alerts."
            >
              <div className="divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface">
                <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      Auto-sweep surplus
                    </p>
                    <p className="text-sm text-muted">
                      Route end-of-month surplus above guardrail into savings.
                    </p>
                  </div>
                  <Checkbox
                    checked={prefs2036.autoSweepSurplus}
                    onChange={() =>
                      updatePrefs2036({
                        autoSweepSurplus: !prefs2036.autoSweepSurplus,
                      })
                    }
                    ariaLabel="Auto-sweep surplus"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      Round-up to debt
                    </p>
                    <p className="text-sm text-muted">
                      Round card purchases to accelerate debt velocity.
                    </p>
                  </div>
                  <Checkbox
                    checked={prefs2036.roundUpToDebt}
                    onChange={() =>
                      updatePrefs2036({
                        roundUpToDebt: !prefs2036.roundUpToDebt,
                      })
                    }
                    ariaLabel="Round-up to debt"
                  />
                </label>
                <div className="space-y-2 px-4 py-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm font-medium text-foreground">
                      Anomaly alert threshold
                    </span>
                    <span className="font-mono text-sm font-medium tabular-nums text-accent">
                      +{prefs2036.anomalyAlertThresholdPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    step={5}
                    value={prefs2036.anomalyAlertThresholdPct}
                    onChange={(e) =>
                      updatePrefs2036({
                        anomalyAlertThresholdPct: Number(e.target.value),
                      })
                    }
                    aria-label="Anomaly alert threshold"
                    className="w-full accent-[var(--accent)]"
                  />
                </div>
              </div>
            </SettingsSection>

            <SettingsSection
              id="money-settings-ledger"
              title="Accounts & categories"
              description="Editors for accounts, categories, merchants, tags, budgets, rules, and recurrence."
            >
              <ul
                role="list"
                className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-px overflow-hidden rounded-[var(--radius-sm)] bg-border"
                aria-label="Ledger and automation"
              >
                {LEDGER_MANAGEMENT_LINKS.map(({ href, label }) => (
                  <li key={href} className="min-w-0">
                    <Link
                      href={href}
                      className="relative flex items-center gap-x-3 bg-background px-4 py-4 text-sm font-semibold text-foreground transition-colors duration-200 hover:bg-muted-surface focus:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foreground fx-press"
                    >
                      <span className="min-w-0 flex-1">{label}</span>
                      <LedgerLinkChevron />
                    </Link>
                  </li>
                ))}
              </ul>
            </SettingsSection>
          </div>
        ),
        menu: (
          <SettingsSection
            id="money-settings-menu"
            title="Show in menu"
            description="Choose which Money tabs appear in the navigation menu. Insights, Add transaction, Spending, and Money settings always stay visible."
          >
            <ul
              role="list"
              className="divide-y divide-border rounded-[var(--radius-sm)] bg-background"
              aria-label="Optional Money menu sections"
            >
              {MONEY_OPTIONAL_SECTION_TAB_KEYS.map((key) => {
                const label = MONEY_OPTIONAL_SECTION_TAB_LABELS[key];
                const checked = visibility[key];
                return (
                  <li key={key} className="min-w-0">
                    <div className="flex items-center gap-3 px-3 py-2.5">
                      <Checkbox
                        checked={checked}
                        onChange={() => setVisible(key, !checked)}
                        ariaLabel={`Show ${label} in Money menu`}
                      />
                      <span className="min-w-0 flex-1 text-sm font-medium text-foreground">
                        {label}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </SettingsSection>
        ),
        "import-export": (
          <SettingsSection
            id="money-settings-import-export"
            title="Import / Export"
            description="CSV import wizards and downloads for Money ledger kinds."
          >
            <div
              className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-border bg-background px-3 py-2.5 text-sm"
              aria-label="Money export all and import all"
            >
              <span className="font-medium text-foreground">All kinds</span>
              <span className="flex flex-wrap gap-3">
                <Link
                  href="/money/import/all"
                  className="font-medium text-accent underline-offset-2 hover:underline"
                >
                  Import all
                </Link>
                <a
                  href="/api/money/export/all"
                  download
                  className="font-medium text-accent underline-offset-2 hover:underline"
                >
                  Export all
                </a>
              </span>
            </div>
            <ul
              role="list"
              className="divide-y divide-border rounded-[var(--radius-sm)] bg-background text-sm"
              aria-label="Money import and export"
            >
              {(
                Object.entries(moneyImportSectionTitle) as [
                  keyof typeof moneyImportSectionTitle,
                  string,
                ][]
              ).map(([kind, label]) => (
                <li
                  key={kind}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                >
                  <span className="font-medium text-foreground">{label}</span>
                  <span className="flex flex-wrap gap-3">
                    <Link
                      href={`/money/import/${kind}`}
                      className="font-medium text-accent underline-offset-2 hover:underline"
                    >
                      Import
                    </Link>
                    <a
                      href={`/api/money/export/${kind}`}
                      className="font-medium text-accent underline-offset-2 hover:underline"
                    >
                      Export
                    </a>
                  </span>
                </li>
              ))}
            </ul>
          </SettingsSection>
        ),
        clone: canClone ? (
          <SettingsSection
            id="money-settings-clone"
            title="Clone Money structure"
            description="Copy accounts, categories, merchants, rules, recurrence, and budgets into another workspace you own. Workspace defaults and sharing are managed in global Settings."
          >
            <form
              className="grid w-full gap-3"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  if (!cloneTargetId) throw new Error("Pick a target workspace");
                  await moneyGraphQLRequest(MONEY_WORKSPACE_CLONE_MUTATION, {
                    targetWorkspaceId: cloneTargetId,
                  });
                  setCloneTargetId("");
                  await refreshWorkspaceCurrency();
                  await refreshMoneyWorkspaceContext();
                  notify.success(
                    "Settings updated",
                    "Money structure cloned into the target workspace.",
                  );
                } catch (err: unknown) {
                  notify.error(
                    "Couldn’t clone workspace",
                    toUserFacingMessage(err, "Something went wrong"),
                  );
                }
              }}
            >
              <Field label="Target workspace">
                <Select
                  value={cloneTargetId}
                  onChange={(e) => setCloneTargetId(e.target.value)}
                >
                  <option value="">Select workspace…</option>
                  {workspaceList
                    .filter((w) => w.role === "owner" && w.id !== moneyWorkspaceId)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                </Select>
              </Field>
              <Button
                type="submit"
                variant="primary"
                className="w-fit"
                disabled={
                  !cloneTargetId ||
                  workspaceList.filter(
                    (w) => w.role === "owner" && w.id !== moneyWorkspaceId,
                  ).length === 0
                }
              >
                Clone now
              </Button>
            </form>
          </SettingsSection>
        ) : null,
      }}
    />
  );
}
