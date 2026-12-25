Result: clean

## Planned cases

- **Detail layout** The authenticated case should load a known installment schedule and assert the visible order of summary, next payment, schedule, and payoff progress. It should exercise a schedule filter and assert the payment control by accessible name. Wait for the loaded summary before checking the new order so the red run fails on the intended difference. [Playwright assertions](https://playwright.dev/docs/test-assertions)
- **Loading layout** Exercise the common detail fallback and check the same section order. Reuse the existing skeleton test pattern and keep the assertion focused on the structure shared with the loaded view.
- **Regression verification** Keep the existing payment submission and schedule pagination coverage. Check the rebuilt page at narrow and wide sizes in both themes. Treat browser launch or auth failures as setup, with a separate run required to confirm the expected red result.
