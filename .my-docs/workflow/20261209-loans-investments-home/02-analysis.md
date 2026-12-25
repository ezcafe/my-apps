# Analysis

**Result:** done

## Context

The two current home pages already emphasize a primary value but the surrounding sections use the full dashboard width and dense layouts. A fresh statement composition can use existing data without changing auth, persistence, or calculations.

## Risks

- The Money statement row branch currently sets a Spending-specific detail return URL. Make the return target configurable for Investments while preserving the current Money default. Allow only the exact existing Investments home pathname in the detail return resolver with its same-origin guard.
- Grouping or capping the investment list can hide records from users. Link to the existing full transaction ledger scoped by investment account IDs and statement date, only when eligible IDs are available. With zero eligible accounts keep the preview empty and avoid exposing an unscoped ledger.
- Investment Results is net cash flow for its period. Keep the period visible and do not relabel it as portfolio value or profit. Loans' summary is in the workspace currency and row amounts use each loan's currency.
- Pending and empty/error states differ. Show retry for query failures and match loading structure to populated views. Keep long names and amounts within the narrow layout.
- Shared insights and detail views already use feature statement stat components. Keep the home UI separate so Insights and detail rendering stay stable.

## Open questions

No product choice blocks the design. Compact the home surfaces using the confirmed Money pattern and available route destinations.
