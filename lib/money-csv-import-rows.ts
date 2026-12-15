import { importTransferGroups, transactionImportRowSchema, type TransactionImportRow } from "./money-import-types";
import type { MoneyCategoryRow } from "@/lib/money-category-ui";
import {
  accountsAuxiliaryTypeColumnHeaders,
  resolveAccountsTypeEnumForImport,
  resolveBoolForImportOptional,
  resolveEnumForImport,
} from "@/lib/money-import-value-map";
import type { MoneyImportFieldDef, MoneyImportKind } from "@/lib/money-import-kinds";
import { moneyImportFieldDefs } from "@/lib/money-import-kinds";
import {
  buildFkIdByCsvMap,
  categoryImportParentPickKey,
  resolveCategoryImportParentFromPick,
  resolveFkValue,
  valuePicksToEnumBoolMap,
  type MoneyImportValuePick,
} from "@/lib/money-import-value-picks";
import {
  normalizeIsoDateTime,
  parseIntCell,
  parseMoneyMinor,
  parseUuidList,
  resolveLeafCategoryId,
  resolveUniqueByName,
  splitList,
} from "@/lib/money-import-resolve";
import {
  accountImportSchema,
  budgetCreateSchema,
  categoryCreateSchema,
  merchantCreateSchema,
  recurrentCreateSchema,
  ruleCreateSchema,
  tagCreateSchema,
} from "@/lib/validators/money";

const BUDGET_SCOPE_ID_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type MoneyCsvImportFkContext = {
  accounts: { id: string; name: string }[];
  merchants: { id: string; name: string }[];
  categories: MoneyCategoryRow[];
  tags: { id: string; name: string }[];
};

function cell(
  row: Record<string, string>,
  columnByField: Record<string, string>,
  key: string,
): string {
  const col = columnByField[key] ?? "";
  if (!col) return "";
  return String(row[col] ?? "").trim();
}

function enumMapFromPicks(
  f: MoneyImportFieldDef,
  picks: Record<string, MoneyImportValuePick> | undefined,
): Record<string, string> {
  return valuePicksToEnumBoolMap(picks, f.enumValues);
}

export function buildMoneyCsvImportRows(
  kind: MoneyImportKind,
  csvRows: Record<string, string>[],
  columnByField: Record<string, string>,
  headers: readonly string[],
  valuePicksByField: Record<string, Record<string, MoneyImportValuePick>>,
  fkCtx: MoneyCsvImportFkContext,
  createdIdByCsvByField: Record<string, Map<string, string>>,
  workspaceCurrency = "USD",
): { rows: unknown[]; errors: { rowNumber: number; message: string }[] } {
  const defs = moneyImportFieldDefs(kind);
  const errors: { rowNumber: number; message: string }[] = [];
  const rows: unknown[] = [];

  const fkMaps: Record<string, Map<string, string>> = {};
  for (const f of defs) {
    if (!f.fk) continue;
    fkMaps[f.key] = buildFkIdByCsvMap(
      valuePicksByField[f.key],
      createdIdByCsvByField[f.key] ?? new Map(),
    );
  }

  const pushErr = (i: number, msg: string) => {
    errors.push({ rowNumber: i + 2, message: msg });
  };

  for (let i = 0; i < csvRows.length; i++) {
    const row = csvRows[i]!;
    try {
      const built = buildOneRow(
        kind,
        row,
        defs,
        columnByField,
        headers,
        valuePicksByField,
        fkCtx,
        fkMaps,
        i,
        workspaceCurrency,
      );
      if (built === null) {
        pushErr(i, "Row skipped (missing required fields)");
        continue;
      }
      const validated = validateBuiltRow(kind, built);
      if (!validated.ok) {
        pushErr(i, validated.message);
        continue;
      }
      rows.push(validated.value);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Invalid row";
      pushErr(i, msg);
    }
  }

  if (kind === "transactions") {
    try {
      importTransferGroups(rows as TransactionImportRow[]);
    } catch (error) {
      pushErr(0, error instanceof Error ? error.message : "Invalid transfer group");
      rows.length = 0;
    }
  }
  return { rows, errors };
}

function buildOneRow(
  kind: MoneyImportKind,
  row: Record<string, string>,
  defs: MoneyImportFieldDef[],
  columnByField: Record<string, string>,
  headers: readonly string[],
  valuePicksByField: Record<string, Record<string, MoneyImportValuePick>>,
  fkCtx: MoneyCsvImportFkContext,
  fkMaps: Record<string, Map<string, string>>,
  rowIndex: number,
  workspaceCurrency: string,
): unknown | null {
  const g = (k: string) => cell(row, columnByField, k);
  const readAmount = (key: string, currency = workspaceCurrency) => {
    const header = columnByField[key]?.replace(/[^a-z]/gi, "").toLowerCase() ?? "";
    const isMinor = header.endsWith("minor") || header.endsWith("minorunits");
    return parseMoneyMinor(g(key), !isMinor, currency);
  };

  switch (kind) {
    case "accounts": {
      const name = g("name");
      if (!name) return null;
      const typeCol = columnByField.type ?? "";
      const nameCol = columnByField.name ?? "";
      const aux = accountsAuxiliaryTypeColumnHeaders(headers, typeCol);
      const typeEnumMap = enumMapFromPicks(
        defs.find((d) => d.key === "type")!,
        valuePicksByField.type,
      );
      let type: string | undefined;
      if (typeCol || nameCol) {
        const t = resolveAccountsTypeEnumForImport(
          row,
          nameCol,
          typeCol,
          aux,
          "Type",
          [
            "checking",
            "savings",
            "cash",
            "credit",
            "loan",
            "investment",
            "other",
          ],
          typeEnumMap,
        );
        type = t || undefined;
      }
      const balanceMinor = readAmount("balanceMinor", g("currency") || workspaceCurrency);
      const sortRaw = g("sortOrder");
      const sortOrder = sortRaw === "" ? undefined : parseIntCell(sortRaw);
      const archRaw = g("archived");
      const archived =
        archRaw === ""
          ? undefined
          : resolveBoolForImportOptional(
              archRaw,
              "Archived",
              enumMapFromPicks(defs.find((d) => d.key === "archived")!, valuePicksByField.archived),
            );
      return {
        name,
        type,
        currency: g("currency") || undefined,
        institution: g("institution") || null,
        balanceMinor,
        sortOrder,
        archived,
      };
    }
    case "categories": {
      const name = g("name");
      if (!name) return null;
      const fKind = defs.find((d) => d.key === "kind")!;
      const kindCol = columnByField.kind ?? "";
      const kindRaw = g("kind");
      const kindValue: "expense" | "income" =
        !kindCol.trim() || !kindRaw.trim()
          ? "expense"
          : (() => {
              const v = resolveEnumForImport(
                kindRaw,
                fKind.label,
                ["expense", "income"],
                enumMapFromPicks(fKind, valuePicksByField.kind),
              );
              return (v === "" ? "expense" : v) as "expense" | "income";
            })();
      const pickKey = categoryImportParentPickKey(rowIndex);
      const pick = valuePicksByField.parentId?.[pickKey];
      const parentId = resolveCategoryImportParentFromPick(
        pick,
        pickKey,
        fkMaps.parentId ?? new Map(),
      ) as string | null | undefined;
      const archRaw = g("archived");
      const archived =
        archRaw === ""
          ? undefined
          : resolveBoolForImportOptional(
              archRaw,
              "Archived",
              enumMapFromPicks(defs.find((d) => d.key === "archived")!, valuePicksByField.archived),
            );
      return { name, kind: kindValue, parentId: parentId ?? null, archived };
    }
    case "merchants":
      return {
        name: g("name"),
        normalizedName: g("normalizedName") || null,
      };
    case "tags":
      return {
        name: g("name"),
        color: g("color") || null,
      };
    case "budgets": {
      const fScopeType = defs.find((d) => d.key === "scopeType")!;
      const scopeRaw = g("scopeType");
      const scopeTypeEnumMap = enumMapFromPicks(
        fScopeType,
        valuePicksByField.scopeType,
      );
      const scopeType = resolveEnumForImport(
        scopeRaw,
        fScopeType.label,
        ["workspace", "category", "account", "tag"],
        scopeTypeEnumMap,
      );
      if (!scopeType) return null;

      const tags = fkCtx.tags ?? [];
      let scopeId: string | null = null;
      if (scopeType !== "workspace") {
        const idRaw = g("scopeId").trim();
        if (!idRaw) return null;
        if (BUDGET_SCOPE_ID_UUID_RE.test(idRaw)) {
          scopeId = idRaw;
        } else if (scopeType === "category") {
          scopeId = resolveLeafCategoryId(fkCtx.categories, idRaw);
        } else if (scopeType === "account") {
          scopeId = resolveUniqueByName(fkCtx.accounts, idRaw, "account");
        } else {
          scopeId = resolveUniqueByName(tags, idRaw, "tag");
        }
      }

      return {
        scopeType,
        scopeId,
        limitAmountMinor: readAmount("limitAmountMinor") as number,
        currency: g("currency") || undefined,
      };
    }
    case "transactions": {
      const fAcc = defs.find((d) => d.key === "accountId")!;
      const accountId = resolveFkValue(
        fAcc,
        g("accountId"),
        valuePicksByField.accountId,
        fkMaps.accountId ?? new Map(),
        fkCtx,
      ) as string;
      const fKind = defs.find((d) => d.key === "kind")!;
      const kindRaw = g("kind");
      let txKind: string | undefined;
      if (kindRaw) {
        txKind = resolveEnumForImport(
          kindRaw,
          fKind.label,
          ["expense", "income", "transfer"],
          enumMapFromPicks(fKind, valuePicksByField.kind),
        );
      }
      const amountMinor = readAmount("amountMinor") as number;
      const occRaw = g("occurredAt");
      const fCat = defs.find((d) => d.key === "categoryId")!;
      const catRaw = g("categoryId");
      let categoryId: string | null | undefined;
      if (catRaw) {
        categoryId = resolveFkValue(
          fCat,
          catRaw,
          valuePicksByField.categoryId,
          fkMaps.categoryId ?? new Map(),
          fkCtx,
        ) as string | null | undefined;
      } else {
        categoryId = null;
      }
      const fMer = defs.find((d) => d.key === "merchantId")!;
      const merRaw = g("merchantId");
      let merchantId: string | null | undefined;
      if (merRaw) {
        merchantId = resolveFkValue(
          fMer,
          merRaw,
          valuePicksByField.merchantId,
          fkMaps.merchantId ?? new Map(),
          fkCtx,
        ) as string | null | undefined;
      } else {
        merchantId = null;
      }
      const tagIdsRaw = g("tagIds");
      const tagNamesRaw = g("tagNames");
      let finalKind = (txKind ?? "expense") as "expense" | "income" | "transfer";
      if (!kindRaw?.trim() && categoryId) {
        const cat = fkCtx.categories.find((c) => c.id === categoryId);
        if (cat?.kind === "expense" || cat?.kind === "income") {
          finalKind = cat.kind;
        }
      }
      return {
        accountId,
        kind: finalKind,
        amountMinor,
        occurredAt: occRaw ? normalizeIsoDateTime(occRaw) : undefined,
        categoryId: categoryId ?? null,
        merchantId: merchantId ?? null,
        notes: g("notes") || null,
        tagIds: tagIdsRaw ? parseUuidList(tagIdsRaw) : undefined,
        tagNames: tagNamesRaw ? splitList(tagNamesRaw) : undefined,
        transferGroupId: g("transferGroupId") || undefined,
        transferDirection: g("transferDirection").toLowerCase() || undefined,
        excludeFromAnalyticsAndBudget: resolveBoolForImportOptional(g("excludeFromAnalyticsAndBudget"), "Exclude from reports", {}),
      };
    }
    case "rules": {
      const name = g("name");
      if (!name) return null;
      const fKind = defs.find((d) => d.key === "kind")!;
      const ruleKind = resolveEnumForImport(
        g("kind"),
        fKind.label,
        ["expense", "income"],
        enumMapFromPicks(fKind, valuePicksByField.kind),
      ) as "expense" | "income";
      const fMa = defs.find((d) => d.key === "matchAccountId")!;
      const fMm = defs.find((d) => d.key === "matchMerchantId")!;
      const maRaw = g("matchAccountId");
      const mmRaw = g("matchMerchantId");
      let matchAccountId: string | undefined;
      let matchMerchantId: string | undefined;
      if (maRaw) {
        const id = resolveFkValue(
          fMa,
          maRaw,
          valuePicksByField.matchAccountId,
          fkMaps.matchAccountId ?? new Map(),
          fkCtx,
        );
        if (id) matchAccountId = id;
      }
      if (mmRaw) {
        const id = resolveFkValue(
          fMm,
          mmRaw,
          valuePicksByField.matchMerchantId,
          fkMaps.matchMerchantId ?? new Map(),
          fkCtx,
        );
        if (id) matchMerchantId = id;
      }
      const fSet = defs.find((d) => d.key === "setCategoryId")!;
      const setRaw = g("setCategoryId");
      let setCategoryId: string | undefined;
      if (setRaw) {
        const id = resolveFkValue(
          fSet,
          setRaw,
          valuePicksByField.setCategoryId,
          fkMaps.setCategoryId ?? new Map(),
          fkCtx,
        );
        if (id) setCategoryId = id;
      }
      const tagIdsRaw = g("tagIds");
      const priRaw = g("priority");
      const actRaw = g("active");
      return {
        name,
        kind: ruleKind,
        priority: priRaw === "" ? undefined : parseIntCell(priRaw),
        active:
          actRaw === ""
            ? undefined
            : resolveBoolForImportOptional(
                actRaw,
                "Active",
                enumMapFromPicks(defs.find((d) => d.key === "active")!, valuePicksByField.active),
              ),
        match: {
          accountId: matchAccountId,
          merchantId: matchMerchantId,
        },
        action: {
          setCategoryId,
          tagIds: tagIdsRaw ? parseUuidList(tagIdsRaw) : undefined,
        },
      };
    }
    case "recurrence": {
      const name = g("name");
      if (!name) return null;
      const fAcc = defs.find((d) => d.key === "templateAccountId")!;
      const accountId = resolveFkValue(
        fAcc,
        g("templateAccountId"),
        valuePicksByField.templateAccountId,
        fkMaps.templateAccountId ?? new Map(),
        fkCtx,
      ) as string;
      const fKind = defs.find((d) => d.key === "templateKind")!;
      const tk = resolveEnumForImport(
        g("templateKind"),
        fKind.label,
        ["expense", "income", "transfer"],
        enumMapFromPicks(fKind, valuePicksByField.templateKind),
      ) as "expense" | "income" | "transfer";
      const amountMinor = readAmount("templateAmountMinor") as number;
      const fCat = defs.find((d) => d.key === "templateCategoryId")!;
      const catRaw = g("templateCategoryId");
      let categoryId: string | null | undefined;
      if (catRaw) {
        categoryId = resolveFkValue(
          fCat,
          catRaw,
          valuePicksByField.templateCategoryId,
          fkMaps.templateCategoryId ?? new Map(),
          fkCtx,
        ) as string | null | undefined;
      } else {
        categoryId = null;
      }
      const fMer = defs.find((d) => d.key === "templateMerchantId")!;
      const merRaw = g("templateMerchantId");
      let merchantId: string | null | undefined;
      if (merRaw) {
        merchantId = resolveFkValue(
          fMer,
          merRaw,
          valuePicksByField.templateMerchantId,
          fkMaps.templateMerchantId ?? new Map(),
          fkCtx,
        ) as string | null | undefined;
      } else {
        merchantId = null;
      }
      const fCad = defs.find((d) => d.key === "cadence")!;
      const cadence = resolveEnumForImport(
        g("cadence"),
        fCad.label,
        ["weekly", "biweekly", "monthly", "quarterly", "yearly"],
        enumMapFromPicks(fCad, valuePicksByField.cadence),
      ) as "weekly" | "biweekly" | "monthly" | "quarterly" | "yearly";
      const tagIdsRaw = g("templateTagIds");
      const actRaw = g("active");
      return {
        name,
        cadence,
        nextRunAt: normalizeIsoDateTime(g("nextRunAt")),
        active:
          actRaw === ""
            ? undefined
            : resolveBoolForImportOptional(
                actRaw,
                "Active",
                enumMapFromPicks(defs.find((d) => d.key === "active")!, valuePicksByField.active),
              ),
        template: {
          accountId,
          kind: tk,
          amountMinor,
          categoryId: categoryId ?? null,
          merchantId: merchantId ?? null,
          notes: g("templateNotes") || null,
          tagIds: tagIdsRaw ? parseUuidList(tagIdsRaw) : undefined,
        },
      };
    }
    default: {
      const _k: never = kind;
      return _k;
    }
  }
}

function validateBuiltRow(
  kind: MoneyImportKind,
  built: unknown,
): { ok: true; value: unknown } | { ok: false; message: string } {
  switch (kind) {
    case "accounts": {
      const p = accountImportSchema.safeParse(built);
      return p.success ? { ok: true, value: p.data } : { ok: false, message: p.error.message };
    }
    case "categories": {
      const p = categoryCreateSchema.safeParse(built);
      return p.success ? { ok: true, value: p.data } : { ok: false, message: p.error.message };
    }
    case "merchants": {
      const p = merchantCreateSchema.safeParse(built);
      return p.success ? { ok: true, value: p.data } : { ok: false, message: p.error.message };
    }
    case "tags": {
      const p = tagCreateSchema.safeParse(built);
      return p.success ? { ok: true, value: p.data } : { ok: false, message: p.error.message };
    }
    case "budgets": {
      const p = budgetCreateSchema.safeParse(built);
      return p.success ? { ok: true, value: p.data } : { ok: false, message: p.error.message };
    }
    case "transactions": {
      const p = transactionImportRowSchema.safeParse(built);
      return p.success ? { ok: true, value: p.data } : { ok: false, message: p.error.message };
    }
    case "rules": {
      const p = ruleCreateSchema.safeParse(built);
      return p.success ? { ok: true, value: p.data } : { ok: false, message: p.error.message };
    }
    case "recurrence": {
      const p = recurrentCreateSchema.safeParse(built);
      return p.success ? { ok: true, value: p.data } : { ok: false, message: p.error.message };
    }
    default: {
      const _k: never = kind;
      return _k;
    }
  }
}
