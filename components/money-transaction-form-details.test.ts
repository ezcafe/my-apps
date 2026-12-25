import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

const formSrc = readFileSync(
  resolve("components/money-transaction-form.tsx"),
  "utf8",
);
const skeletonSrc = readFileSync(
  resolve("components/money-dashboard-skeleton.tsx"),
  "utf8",
);

describe("/money/new form details merge", () => {
  it("uses shared showDetails (not showMoreDetails / Notes & extras)", () => {
    assert.match(formSrc, /useMoneyDetailsDisclosure/);
    assert.doesNotMatch(formSrc, /showMoreDetails/);
    assert.doesNotMatch(formSrc, /Notes & extras/);
  });

  it("places MoneyDetailsToggle next to Save transaction and does not register header actions", () => {
    assert.doesNotMatch(
      formSrc,
      /useHeaderActionsSetter|useMoneyDetailsHeaderActions/,
    );
    assert.match(
      formSrc,
      /\{submitLabel\}[\s\S]{0,200}<MoneyDetailsToggle|<MoneyDetailsToggle[\s\S]{0,200}\{submitLabel\}/,
    );
  });

  it("defaults transaction mode details off; recurrence may start on", () => {
    assert.match(
      formSrc,
      /useMoneyDetailsDisclosure\(isRecurrenceMode\)|useMoneyDetailsDisclosure\(false\)/,
    );
  });

  it("hides Date / Notes / Merchant / Tags when details off", () => {
    assert.match(
      formSrc,
      /showDetails\s*\?\s*\([\s\S]*MoneyDateQuickPick|\{showDetails\s*\?[\s\S]*MoneyDateQuickPick|showDetails\s*&&[\s\S]*MoneyDateQuickPick/,
    );
    // Notes gated (not always-visible Write-B carve)
    assert.doesNotMatch(
      formSrc,
      /Write-B control behind a collapsed toggle/,
    );
  });

  it("uses one picker trigger and matching loading placeholder per field", () => {
    for (const [kind, label] of [["category", "Category"], ["account", "Account"], ["merchant", "Merchant"]]) {
      assert.match(formSrc, new RegExp(`rowPicker="${kind}"\\s+rowPickerAppearance="filter"`));
      assert.match(formSrc, new RegExp(`<MoneyRowPickerSkeleton legend="${label}" appearance="filter"`));
    }
  });

  it("keeps occurredAt defaulting to today for hidden Date submit", () => {
    assert.match(formSrc, /dateToOccurredAt\(localDateString\(\)\)/);
    assert.match(formSrc, /occurredAt/);
  });

  it("hides Exclude and Repeat when details off; shows when on", () => {
    const tagsIdx = formSrc.indexOf('label="Tags"');
    const excludeIdx = formSrc.indexOf("Exclude from Insights and budget");
    const repeatIdx = formSrc.indexOf('ariaLabel="Repeat this transaction"');
    assert.ok(tagsIdx >= 0, "Tags field present");
    assert.ok(excludeIdx > tagsIdx, "Exclude after Tags");
    assert.ok(repeatIdx > excludeIdx, "Repeat after Exclude");

    // Closing showDetails (fragment + ternary) must not appear between Tags and Exclude —
    // Exclude/Repeat stay inside the same details gate as Date/Notes/Merchant/Tags.
    const betweenTagsAndExclude = formSrc.slice(tagsIdx, excludeIdx);
    assert.doesNotMatch(
      betweenTagsAndExclude,
      /<\/\>\s*\)\s*:\s*null\}\s*<\/\>\s*\)\s*:\s*null\}/,
    );

    const gateOpen = formSrc.lastIndexOf("{showDetails ? (", tagsIdx);
    assert.ok(gateOpen >= 0, "showDetails gate precedes Tags");
    assert.match(
      formSrc.slice(gateOpen, repeatIdx + 40),
      /showDetails\s*\?[\s\S]*Exclude from Insights and budget[\s\S]*Repeat this transaction/,
    );
  });
});

describe("/money/new skeleton details-off parity", () => {
  it("omits Date, Notes, and extra fields in the initial loading state", () => {
    const dashFn = skeletonSrc.slice(
      skeletonSrc.indexOf("export function MoneyDashboardSkeleton"),
    );
    assert.doesNotMatch(dashFn, /legend className="text-muted">Date</);
    assert.doesNotMatch(dashFn, /aria-label="Notes"/);
    assert.doesNotMatch(dashFn, /Notes &amp; extras|Notes & extras/);
    assert.doesNotMatch(dashFn, /Show more information/);
    assert.doesNotMatch(dashFn, /Show details/);
    assert.match(dashFn, /max-w-2xl/);
  });

  it("omits Exclude and Repeat blocks when details-off default", () => {
    const dashFn = skeletonSrc.slice(
      skeletonSrc.indexOf("export function MoneyDashboardSkeleton"),
    );
    assert.doesNotMatch(dashFn, /Exclude from Insights and budget/);
    assert.doesNotMatch(dashFn, /Repeat this transaction/);
  });
});

describe("MoneyTransactionForm recurrence 2036 & shared transaction editor", () => {
  const editFormSrc = readFileSync(
    resolve("components/transaction-edit-form.tsx"),
    "utf8",
  );
  const editLazySrc = readFileSync(
    resolve("components/transaction-edit-form-lazy.tsx"),
    "utf8",
  );
  const editModalSrc = readFileSync(
    resolve("components/transaction-edit-modal.tsx"),
    "utf8",
  );

  it("enables 2036 max-w-2xl form in recurrence mode and opens allFieldsOpen by default", () => {
    assert.doesNotMatch(formSrc, /style === "2036" && !isRecurrenceMode/);
    assert.match(formSrc, /isRecurrenceMode\s*\|\|[\s\S]*Boolean\(instrumentPrefillId\)/);
  });

  it("uses the shared MoneyQuickEntryFields, VND-safe parsing, detail variant, and More fields for editing", () => {
    assert.match(editFormSrc, /max-w-2xl/);
    assert.match(editFormSrc, /import \{ MoneyQuickEntryFields \} from "@\/components\/money-quick-entry-fields"/);
    assert.match(editFormSrc, /<MoneyQuickEntryFields/);
    assert.match(editFormSrc, /destinationAccount=\{\{ selectedId: effectiveToAccountId, onSelect: setToAccountId \}\}/);
    assert.match(editFormSrc, /hideNotes/);
    assert.match(editFormSrc, /parseMoneyEntryAmount\(amountMajor, entryCurrency\)/);
    assert.match(editFormSrc, /formatMoneyEntryAmount\(/);
    assert.match(editFormSrc, /variant\?: "page" \| "modal" \| "inline" \| "detail"/);
    assert.match(editFormSrc, /const isDetail = variant === "detail";/);
    assert.match(editFormSrc, /const finishSuccess = async \(action: "save" \| "delete"\)/);
    assert.match(editFormSrc, /await finishSuccess\("save"\)/);
    assert.match(editFormSrc, /await finishSuccess\("delete"\)/);
    assert.match(editFormSrc, /showDelete=\{Boolean\(onDelete\) \|\| variant === "detail" \|\| variant === "page"\}/);
    assert.match(editFormSrc, /import \{ Modal \} from "@\/components\/ui\/modal"/);
    assert.match(editFormSrc, /const \[deleteConfirmOpen, setDeleteConfirmOpen\] = useState\(false\)/);
    assert.match(editFormSrc, /title="Delete transaction\?"/);
    assert.match(editFormSrc, /onClick=\{\(\) => void handleDelete\(\)\}/);
    assert.match(
      editFormSrc,
      /if \(action === "delete" && isDetail\) \{\s*router\.push\(returnTo\);\s*await invalidateMoneyTransactionQueries\(queryClient, \{ includeInvestmentJournal: true \}\);\s*return;/,
    );
    assert.match(editFormSrc, /moreDetails=\{\s*<MoneyTransactionMoreFields\s+merchantPicker=/);
    const quickSkeletonSrc = readFileSync(
      resolve("components/money-analytics-skeleton.tsx"),
      "utf8",
    );
    const fnBody = quickSkeletonSrc.slice(
      quickSkeletonSrc.indexOf("export function MoneyQuickAddSkeleton"),
      quickSkeletonSrc.indexOf("export function MoneyLedgerFilterSkeleton"),
    );
    assert.doesNotMatch(fnBody, /rounded-\[var\(--radius-md\)\] border border-border bg-surface p-5/);
  });

  it("uses the shared toolbar skeleton for inline and modal edits", () => {
    for (const source of [editLazySrc, editModalSrc]) {
      assert.match(source, /<MoneyQuickAddSkeleton editing/);
    }
    assert.match(
      editFormSrc,
      /<MoneyQuickAddSkeleton[\s\S]*editing[\s\S]*showDelete=\{Boolean\(onDelete\) \|\| variant === "detail" \|\| variant === "page"\}/,
    );
    assert.match(editModalSrc, /42rem/);
  });
});
