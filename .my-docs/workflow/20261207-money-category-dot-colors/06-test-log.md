# Test log

**Result:** success  
**Test path last run:** lite  
**Smoke source:** Build-verify

## Browser regression

Both Chromium cases passed in 20.4 seconds. They verify that the category dot keeps its color when search moves its row, in light mode (7.6 seconds) and dark mode (3.1 seconds).

```sh
E2E_STORAGE_STATE=e2e/.auth/user.json E2E_WEB_SERVER_COMMAND='pnpm exec next dev --webpack -H localhost' pnpm exec playwright test e2e/money-2036-pages.spec.ts -g 'Money category dot keeps'
```

The local dev server reported `ResponseAborted` during shutdown. Playwright exited with status 0. [Playwright CLI](https://playwright.dev/docs/test-cli)

## Build verification

All 40 focused unit tests passed. Type checking, lint, and `git diff --check` passed.
