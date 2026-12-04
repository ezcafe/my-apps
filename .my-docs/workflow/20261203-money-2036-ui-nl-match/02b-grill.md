# 02b — Grill: Stress-Test Decisions

- **Result:** `frontier-empty`

## Round 1 (Frontier) — Settled

❓ **Q1** - **Remove `style === "2036"` layout gate in `/money/insights`**: Currently `AnalyticsDashboard` still checks `style === "2036"` to render `Analytics2036Horizon`, while `/money/new`, `/money/transactions`, and `/money/settings` always render the 2036 hairline layout. Should we remove that `style === "2036"` layout gate so `/money/insights` always uses the 2036 hairline layout (while keeping the `/settings` `2036` / `quiet` color/token preset working)?

➡️ Yes — always render the 2036 hairline layout in `/money/insights`, matching the rest of `/money/*`.
✅ **User Answer:** Yes — always render the 2036 hairline layout in `/money/insights` (keep `quiet`/`2036` color preset in `/settings`).

---

❓ **Q2** - **Upgrade shared `FeatureImportAllWizard` for all callers**: `/money/import/all`, `/loans/import/all`, and `/baby/import/all` all share `FeatureImportAllWizard`. Should we upgrade `FeatureImportAllWizard` itself to the `max-w-3xl` 2036 hairline sheet so all three routes get consistent styling without duplicating the component?

➡️ Yes — upgrade `FeatureImportAllWizard` in place to the `max-w-3xl` 2036 hairline sheet.
✅ **User Answer:** Yes — upgrade `FeatureImportAllWizard` in place to the `max-w-3xl` 2036 hairline sheet (updates `/money`, `/loans`, `/baby`).

---

❓ **Q3** - **Full 2036 hairline conversion across `/loans/*` and `/investments/*`**: Should we convert all `/loans/*` and `/investments/*` surfaces (overview, insights, detail/edit/new, instruments, settings, import, and their loading skeletons) to 2036 hairline sheets (`rounded-[var(--radius-md)] border border-border bg-surface`, `divide-y`, hairline summary strips) while keeping all existing charts, forms, and routes intact?

➡️ Yes — convert all `/loans/*` and `/investments/*` pages and matching skeletons to 2036 hairline sheets.
✅ **User Answer:** Yes — convert all `/loans/*` and `/investments/*` pages and matching skeletons to 2036 hairline sheets.

---

❓ **Q4** - **NL transfer destination account & conservative fuzzy matching**: When typing `"transfer 2m from Techcombank to Vietcombank"`, should `parseTransactionNL` also detect the destination account (`toAccountId` / `toAccountName`) via `to`/`into` prepositions, and use conservative matching tiers (diacritic-folded word-boundary > prefix ≥ 3 chars > acronym ≥ 2 chars) so partial/Vietnamese names match without noisy false positives?

➡️ Yes — support `toAccountId` for transfers and use conservative diacritic-folded word-boundary / prefix / acronym tiers.
✅ **User Answer:** Yes — support `toAccountId` for transfers (`to`/`into`) and conservative diacritic-folded word-boundary / prefix / acronym tiers.
