# 01 — Idea & Framing: Minimal 2036 App UI Redesign

- **Result:** `confirmed`
- **Size:** Project with written design (4 core screens + shared 2036 theme/shell).
- **Has UI (tentative):** `yes` (Has API / DB / auth/PII/schema: `no` — UI-only redesign keeping existing functionalities).

## Summary

Redesign the app into a minimal, dark-first 2036 interface (`#101012` canvas, `#18181B` elevated surfaces, `rgba(255,255,255,0.08)` hairline dividers, `tabular-nums`, and restrained emerald/amber/coral state signals) across four core experiences—Manual Input, List Transactions, Analytics Charts, and Settings—while preserving all existing backend and feature functionality.

## Goals

- **Shared 2036 System:** Dark-first layered surfaces with 1px hairline dividers, grotesk sans-serif with `tabular-nums`, restrained semantic signals (`#34D399` surplus/yield, `#FBBF24` tightness, `#F87171` debt/anomalies), and removal of multi-column sidebars, modal pop-ups, and multi-tab chrome in favor of whitespace and inline progressive disclosure.
- **Manual Input (`max-w-2xl mx-auto`):** Single borderless natural-language command bar, live interactive token pills beneath + minimal tactile keypad toggle, real-time hairline impact preview strip, and `Confirm & Route` pill CTA (`⌘ + Enter`).
- **List Transactions:** Chronological stream grouped under sticky date headers with daily net cash-flow delta, conversational search/filter pill + 3 mode toggles (`All`, `Needs Review`, `Recurring`), 4 data points per row, and smooth inline expansion (no modal) with quick actions.
- **Analytics Charts:** Single unified Predictive Horizon view with top-left hero metric + period selector (`30D`, `1Y`, `Debt-Free Horizon`), full-width continuous scrubber chart (historical actuals left, dashed projection right, floating crosshair pill), and at most 3 hairline insight cards (`Cash-Flow Guardrail`, `Debt Velocity`, `Portfolio Drift`).
- **Settings (`max-w-3xl mx-auto`):** Single-column Autonomous Rules & Preferences sheet with instant jump-search bar, hairline-separated sections (`AI Automation`, `Debt & Yield Routing`, `Connected Institutions`, `Display & Privacy`) with precision sliders/toggles, and compact institution sync rows.

## Non-Goals & Anti-Goals

- **No backend/DB/API changes:** Keep existing GraphQL/REST endpoints, database schema, and business logic intact (UI-only).
- **No heavy chrome:** Avoid multi-column sidebars, dense zebra-striped data tables, modal pop-ups for row details, and multi-widget pie/bar chart grids.
- **No non-money feature rewrites unless requested:** Keep other workspace modules (e.g., Baby, Foods) functional without breaking their routes.

## Constraints & Repo Alignment

- **Tech stack:** Next.js 16.4 (App Router), React 19, Tailwind CSS v4 (`app/globals.css`), `@visx/*` 4.0 for charts, `components/ui/*` primitives.
- **Repo rules (`AGENTS.md` / `docs/DESIGN_GUIDE.md`):** Semantic CSS tokens (no hard-coded hex in feature JSX), concentric radii (`--radius-md` / `--radius-sm`), CSS-only microinteractions, skeleton parity for every modified screen, and light/dark mode support in `/settings`.
- **UI-only gaps to confirm:** Several 2036 UI concepts (e.g., natural-language split/loan parsing, `Daily Safe-to-Spend` simulation, `Needs Review` filter, `Auto-sweep` automation rules, and `Connected Institutions` live sync status) do not have dedicated backend APIs yet and would need client-side parsing/derivation or local UI state unless wired to existing endpoints.

## Confirmed Scope (Ideation Decision)

User confirmed the recommended **Default 2036 scope**:
- **Target routes:** `/money/new`, `/money/transactions`, `/money/insights`, `/settings`, and `/money/settings`.
- **UI-only 2036 previews:** Client-side natural-language parsing and local UI state for new 2036 preview capabilities (e.g., NL split parsing, `Daily Safe-to-Spend` simulation, `Needs Review` filter, `Auto-sweep` automation rules, `Connected Institutions` sync rows) while keeping all existing backend APIs, DB schema, and mutations intact.
- **Theme preset:** Add the 2036 dark-first palette (`#101012` canvas, `#18181B` elevated surfaces, `rgba(255,255,255,0.08)` hairline dividers) while preserving light/dark mode switching in `/settings`.
