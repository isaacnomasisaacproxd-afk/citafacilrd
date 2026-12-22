---
name: playwright
description: Use Playwright for browser-based end-to-end testing, smoke checks, accessibility-oriented interaction checks, and responsive verification of the CitaFácil RD web application.
---

# Playwright — CitaFácil RD

Use Playwright to verify real user journeys in the existing Next.js application. This skill is a project workflow guide; the Playwright npm package and browser binaries must be installed in the development environment before tests can run.

## Setup

1. Inspect `package.json` and the lockfile first.
2. If `@playwright/test` is absent, install it as a development dependency with `npm install -D @playwright/test`.
3. Install Chromium with `npx playwright install chromium`.
4. Add a `playwright.config.ts` using the Next.js dev server, a stable base URL, and separate desktop/mobile projects when useful.
5. Keep tests under `tests/e2e/`. Never store credentials in test files; use environment variables and test-only accounts.

## Testing rules

- Start with smoke tests for public routes and the primary booking journey.
- Verify navigation, forms, validation, loading, empty, success and error states.
- Use semantic locators such as role, label and placeholder; avoid brittle CSS selectors.
- Do not submit real bookings, send real messages, charge payments, or modify production data. Use a local/staging environment and seeded test data.
- Test responsive layouts at mobile and desktop widths, keyboard navigation, focus visibility, and reduced-motion behavior.
- Capture traces/screenshots on failure and report the exact command and outcome.
- Do not claim tests passed unless the browser tests actually ran successfully.

## Suggested commands

```bash
npx playwright test
npx playwright test --ui
npx playwright test --project=chromium
npx playwright show-report
```
