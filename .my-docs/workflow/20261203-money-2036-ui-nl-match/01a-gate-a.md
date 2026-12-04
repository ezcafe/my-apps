# 01a — Gate A: Framing & Scope Check

- **Result:** `ok`
- **Checked against:** `01-idea.md` + `00-run.md` (`ideation-confirmed` with provenance)

## Framing Review

1. **Clarity:** Goal is unambiguous and split into two clear workstreams:
   - **Workstream A (2036 Hairline UI Unification):** Remove remaining `style === "2036"` gates and legacy boxed layouts across `/money/insights`, `/money/import/all`, remaining Money modals/cards/skeletons, `/loans`, and `/investments`.
   - **Workstream B (NL Transaction Input Matching):** Upgrade `lib/money-nl-parser.ts` (diacritic folding, word-boundary/prefix/acronym/fuzzy scoring, preposition priority, smart kind inference), form sync in `components/money-transaction-form.tsx` (track auto-matched vs. manual selection, clear stale auto-matches), and lightweight inline Account/Category suggestion chips in `components/money-nl-input-bar.tsx`.
2. **Scope & Flags:**
   - **Has UI / API / DB / auth/PII/schema:** `yes | no | no | no` — pure client-side UI, NL parser, and form state. No backend API, DB, or schema changes.
   - **Constraints:** Must follow `AGENTS.md` and `docs/DESIGN_GUIDE.md` (semantic CSS tokens, concentric `--radius-md` / `--radius-sm`, CSS-only microinteractions, `repeat(auto-fit, minmax(...))`, light/dark mode parity, mandatory skeleton parity, and TDD for bug/regression fixes).
3. **Verdict:** Framing and scope are clear and complete. Proceed to `skim`.
