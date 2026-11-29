# Semester OS Lite

Semester OS Lite is a Web Programming Midterm 2 project. It uses HTML, CSS, vanilla JavaScript and Vite. Tasks, events, study blocks, and settings are stored locally in the browser.

## Run locally

Install dependencies with `npm ci`. Start the development server with `npm run dev` or build the production site with `npm run build`.

## Automated tests

Run `npm test` for Vitest module tests and Playwright browser tests. Browser tests start their own local Vite server and use a clean browser context per case. They intercept Google Calendar, Google Identity, and Open-Meteo requests with synthetic responses.

The tests use system Chromium on Linux when available. For Playwright-managed Chromium, install it with `npx playwright install chromium`. Set `CHROMIUM_PATH` to use a specific executable. Run `npm test -- tests/audit.test.mjs` for the module tests alone.

## Local data and backups

Export a JSON backup before moving the app to another browser or origin. The app keeps the version 1 storage key and reads existing version 1 data. If it cannot load the stored document, it opens with empty data and preserves the original document under a timestamped `semester-os-lite:data:v1:recovery:` key before replacing it on the next successful change. The same recovery copy is kept when repairing deleted-task references left by old planner previews.

## Midterm audit contributions

Codex added regression tests and prepared the audit fixes for stale planner previews, recurring-event edits, backup validation and storage failures, calendar import/export, Google OAuth and request handling, and weather reset. The audit used synthetic records and made no writes to a real Google Calendar.
