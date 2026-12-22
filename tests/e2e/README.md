# Playwright setup

## Install locally

```bash
npm install
npx playwright install chromium
```

On Linux CI, use `npx playwright install --with-deps chromium`.

## Run

```bash
npm run test:e2e
npm run test:e2e:ui
```

To test a deployed preview without starting Next.js locally:

```bash
PLAYWRIGHT_BASE_URL=https://your-preview-url npm run test:e2e
```

The smoke tests intentionally avoid authentication, real bookings, payment flows and production data. Add those journeys only against a dedicated staging project with seeded test accounts.
