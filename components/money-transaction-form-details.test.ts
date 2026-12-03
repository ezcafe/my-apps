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

  it("passes chip n=2 when details off and QUICK_PICK_N when on", () => {
    assert.match(
      formSrc,
      /quickPickN\s*=\s*showDetails\s*\?\s*QUICK_PICK_N\s*:\s*2/,
    );
    assert.match(formSrc, /n=\{quickPickN\}/);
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
  it("omits Date / Notes / extras and uses two-chip density", () => {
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

describe("MoneyTransactionForm recurrence 2036 & TransactionEditForm hairline sheet", () => {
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

  it("restyles TransactionEditForm onto max-w-2xl hairline sheet with rounded-[var(--radius-sm)] pills", () => {
    assert.match(editFormSrc, /max-w-2xl/);
    assert.doesNotMatch(editFormSrc, /max-w-4xl/);
    assert.match(
      editFormSrc,
      /divide-y divide-border rounded-\[var\(--radius-md\)\] border border-border bg-surface/,
    );
    assert.doesNotMatch(editFormSrc, /bg-surface-raised/);
  });

  it("updates TransactionEditFormLazy and TransactionEditModal skeletons to max-w-2xl hairline sheet", () => {
    assert.match(editLazySrc, /max-w-2xl/);
    assert.doesNotMatch(editLazySrc, /max-w-4xl/);
    assert.match(
      editLazySrc,
      /divide-y divide-border rounded-\[var\(--radius-md\)\] border border-border bg-surface/,
    );
    assert.match(editModalSrc, /42rem/);
    assert.match(
      editModalSrc,
      /divide-y divide-border rounded-\[var\(--radius-md\)\] border border-border bg-surface/,
    );
  });
});
