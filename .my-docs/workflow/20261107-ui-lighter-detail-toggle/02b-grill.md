# Grill log

**Result:** frontier-empty

**Grill open** = ¬Notes `grill-skip` ∧ (no `02b` ∨ Result ≠ `frontier-empty`) (incl. template **`pending`** alone — does not close). **Closed** on Notes `grill-skip` (parent after Parent-relay **or** labeled solo after AskQuestion) **or** Result `frontier-empty` only — Result `skipped` does **not** close — [../grill.md](../grill.md) · [../derive-next.md](../derive-next.md) · [../solo-entry.md](../solo-entry.md) · [../hitl.md](../hitl.md).

## Design tree summary

- **Settled (ideation):** Surfaces `/money`, `/money/new`, `/money/insights`; hide lists + complement always-visible; toggle defaults **off** every visit; no persistence / storage / API; UI-only Has.
- **Settled (Round 1):** Shared session Show/Hide details (independent of `?more=`); form Date+Notes (+ Merchant/Tags) behind same flag; Insights hide Income vs expenses + net chart, Spend full-width, `?more=` orthogonal; chips details-off = top 2 + picker, details-on = `QUICK_PICK_N` (5).
- **Frontier:** empty — Grill closed.
- **Blocked:** none.

## Round log

### Round 1

❓ **Q1** - **Shared details control**: Use one session `useState` (or tiny hook) per page mount — label like “Show details” / “Hide details” (ghost `Button` or Switch near top of stack, after period chip where present) — **independent** of insights `?more=` and **not** URL/localStorage?

➡️ Recommended: **yes** — keeps Q3 “off every visit”; avoids fighting `?more=1` share/e2e; one clear control for the hide list.

**Answer:** yes (accept recommendation)

---

❓ **Q2** - **`/money/new` form merge**: Put Date + Notes behind this details flag (details off = hidden), and fold today’s Merchant/Tags “Notes & extras” into the **same** flag (details on shows Date, Notes, Merchant, Tags). Drop the old rule that Notes stay always visible?

➡️ Recommended: **yes** — matches ideation hide list; one disclosure instead of two competing controls. Date still defaults to today when hidden.

**Answer:** yes (accept recommendation)

---

❓ **Q3** - **Insights hero when details off**: Hide Income vs expenses + net-balance chart; let Spend-by-category use the full hero width (update `ANALYTICS_HERO_*` / skeleton in same change). Keep existing “more insights” teasers/expand as today (orthogonal)?

➡️ Recommended: **yes** — lighter default without empty side slots; `?more=` stays a separate secondary-charts path.

**Answer:** yes (accept recommendation)

---

❓ **Q4** - **Category / Account chips**: When details off, show **top 2** usage chips + Other picker only; when details on, restore today’s `QUICK_PICK_N` (5)?

➡️ Recommended: **yes** — matches “top 2 + picker”; details on restores current density.

**Answer:** yes (accept recommendation)

### Round 1 close

Parent-relay answer (exact): `"yes"` — accept **all four** Round 1 recommendations as written. No further frontier questions. Result → `frontier-empty`.

## Edge scenarios (locked)

| Scenario | Rule |
|----------|------|
| Details off + filters already applied | Keep applied query; show period chip; no filter edits until details on |
| Details off + selection outside top 2 | Selection stays; Other picker reflects it; chips still only top 2 |
| Details off on Insights + `?more=1` | Side hero charts still hidden by details; more-insights block follows existing more path |
| Remount / revisit | Details always starts off |
