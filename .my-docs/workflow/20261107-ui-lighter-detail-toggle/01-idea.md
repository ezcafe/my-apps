# Idea / framing

## Intent

Make dense Money UI surfaces feel lighter by default: show a smaller everyday set of information, and put rarely used detail behind an explicit toggle (or equivalent show/hide control). Personal apps monorepo (Next.js shell + Money feature).

## Goals

- Default view stays useful with less visual weight and fewer competing signals.
- Full / detailed data stays reachable via a clear UI control (toggle, “Show more information”, density switch, or similar).
- Preference should feel intentional and reversible (not a one-way hide).
- **In-scope surfaces (from Q1):** `/money`, `/money/new`, and `/money/insights` only for this pass.
- **Toggle default (from Q3):** details start **off** on every visit; do not remember the last choice; no persistence / storage / API for the preference.
- **Control labels (amend):** “Show more information” / “Hide more information” (not “Show details” / “Hide details”).
- **Control placement (amend settle-gen 2):** In the Money **page header** actions row (after “Add transaction” when that CTA is present); not in the page body after the period chip or inside the form grid.

## Scope — what hides vs what stays

Parsed from user answers to Q1 + Q2 + Q3, plus design-backloop amend.

**Always-visible rule (Q2):** when details are off, keep **the remaining data** on each surface — everything that was **not** listed as rarely used in Q1 (+ amend). No extra carve-outs. Always-visible = complement of the hide-until-details list.

**Toggle memory (Q3):** session UI state only. Default = off on each visit / load. No localStorage, cookies, DB, or API for this preference.

| Surface | Rarely used (hide until details on) | Always visible (details off) |
|---------|-------------------------------------|------------------------------|
| `/money` | Filter bar; Savings rate | All other content on that screen (complement of the hide list) |
| `/money/new` | Date; Notes; Merchant; Tags; Exclude from Insights and budget; Repeat this transaction; Category and Account beyond the top 2 — user mainly uses top 2 + picker | All other form content; Category/Account as top 2 + picker (complement of the hide list) |
| `/money/insights` | Filter bar; Savings rate; Income vs expenses; “How does net balance change over time?” (net cumulative) | **Spend by category** chart (always — full width **and** full hero height matching triad Spend footprint when details off); all other content on that screen not in the hide list |

## Non-goals

- Redesigning the whole design system or all product routes in one pass (unless the user later expands scope).
- Removing data sources or APIs permanently without a way to see them again.
- Persisting or syncing the details-toggle preference (explicitly out of scope per Q3).
- Changing backend schemas or adding APIs for preference storage.
- Other Money (or non-Money) routes beyond the three surfaces above — out of scope unless expanded later.

## Anti-goals

- Hiding critical actions or primary navigation behind the detail toggle (Add transaction stays a separate header CTA ahead of the toggle when present).
- Shipping a denser “full” mode that is even harder to scan than today.
- Shell-wide density changes that break feature-specific layouts without checking those surfaces.
- Collapsing Category / Account so far that the top-2 + picker path is worse than today.
- Hiding anything beyond the Q1 rarely-used list when details are off (no extra carve-outs).
- Remembering the toggle across visits (would fight the Q3 “off every visit” rule).

## Constraints

- Follow existing clean-minimal / DESIGN_GUIDE tokens and primitives; keep skeleton parity if layout structure changes.
- Mode simple / review lite; proposed Has: UI=yes, API=no, DB=no, auth/PII/schema=no — session UI state only; Q3 closed the “remember” path that might have needed storage.
- Surfaces, always-visible rule, and toggle memory are **settled for this pass** pending confirm.

## Has UI (tentative)

yes

## Proposed Has (for parent card)

- Has UI: yes
- Has API: no
- Has DB: no
- Has auth/PII/schema: no

## Skip option

You can say **“just start”** (or similar) to skip further brainstorm questions. Parent would then stamp Notes `ideation-skip` with provenance; we would still record the significant how-it-gets-made choice in one line from whatever is already known.

## Shared understanding

- [x] User confirmed (brainstorm hard-gate) — parent Notes `ideation-confirmed` · user: "yes, do it"

### Final shared-understanding summary (after Q1–Q3)

You want Money to feel lighter on three screens: `/money`, `/money/new`, and `/money/insights`. Rarely used chrome and secondary analysis sit behind a “more information” toggle so they stop competing by default. When details are off, keep exactly the complement of the hide list — no extra carve-outs.

- **`/money`:** hide filter bar and Savings rate; keep the rest.
- **`/money/new`:** hide Date, Notes, Merchant, Tags, Exclude from Insights and budget, and Repeat this transaction; Category/Account stay as top 2 + picker until details on; keep every other form control not named as rare.
- **`/money/insights`:** hide filter bar, Savings rate, Income vs expenses, and “How does net balance change over time?”; **always show Spend by category** at full width and full triad-height footprint when details off (not clipped shorter than the triad Spend slot); keep the rest of that screen.
- **Toggle:** defaults **off** on every visit; labels “Show more information” / “Hide more information”; lives in the page header actions (Add transaction first when present; alone on `/money/insights` and `/money/new`); do not remember last choice; session UI state only — no persistence, storage, or API for the preference.

Overall size: small UI-only change on those three Money surfaces (Mode simple). Proposed Has stays UI=yes, API=no, DB=no, auth/PII/schema=no.

### Open question (ideation confirm)

**Confirm:** Does this framing match what you want (yes / tweak)?
