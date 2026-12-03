# 01a — Gate A

- **Result:** `ok`

## Framing & Scope Check

- **Goal clarity:** Clear — apply the 2036 minimal UI (`data-style="2036"` tokens, hairline sheets, stream rows, pill controls, zero-box aesthetic) across **all** Money pages and components, removing the legacy `quiet` vs `2036` layout branching inside Money.
- **Confirmed scope (from user ideation answers):**
  - **Q1:** Replace legacy Money UI everywhere inside Money (remove `style === "2036"` vs `"quiet"` layout branching in Money).
  - **Q2:** Apply 2036 stream + hairline summary strip to `/money/bills`, `/money/savings`, `/money/spending`, `/money/transactions`; apply 2036 hairline sheet + pill controls to `/money/transactions/[id]`, `/money/import/*`, `/money/settings/*` entity sub-pages, plus Money shell/tabs/nav and matching loading skeletons.
- **Constraints:** UI-only (`Has UI=yes`, `Has API/DB/auth=no`). Must preserve `AGENTS.md` + `docs/DESIGN_GUIDE.md` rules (semantic tokens, concentric radii, CSS-only microinteractions, `repeat(auto-fit, minmax(...))`, light/dark parity, mandatory skeleton parity).
- **Proceed:** Ready for `skim`.
