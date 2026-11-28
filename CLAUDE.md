# CLAUDE.md

Farm records app for Oleraha, a small Improved Kienyeji poultry farm in Kenya. Owner: Anthony Oluoch. Day-to-day user: his sister Lucy, on her phone. British English, KES, en-GB dates. Phone first, big touch targets.

## Layout

- `public/` is the whole app, served as-is by Firebase Hosting. No build step for app code.
  - `app.js` screens, events, Firestore listeners and writes. `calc.js` pure calculations (tested). `strings.js` every piece of screen text (for translation later). `seed.js` starting records. `firebase-config.js` the console's config block. `sw.js` offline app shell.
  - `vendor/firebase.js` is the Firebase SDK bundled by `npm run build` from `src/firebase-sdk.js`. It's committed on purpose so deploy needs no build. Rebuild only when changing the SDK version or the list of exports.
- `firestore.rules` is the access list: Gmail addresses allowed in. One place, by design.
- `tests/calc.test.mjs` runs with `npm test`. `tests/rules/` needs the Firestore emulator (`npm run test:rules`).

## Data (all under `farms/oleraha`)

Farm doc: `name`, `settings` {startDate, bagKg, bagPrice, maizeKg, mixDays, lowDays, saleDate, eggsOn}. Subcollections: `pens`, `flock`, `feed`, `money`, `eggs`, `health`, `checklist` (one doc per date). Field names are in the handoff's data model; `mixDays` replaced `daysPerBag` and `maizeKg` replaced `mixKg` once it was settled that the whole bag goes into an 80 kg mix that lasts 6 days.

## Rules of thumb

- Keep calculations in `calc.js` and add a test when touching them.
- Keep all user-visible text in `strings.js`.
- Writes aren't awaited; Firestore queues them offline. Don't block the UI on the network.
- `render()` replaces `#main` on every snapshot; `captureForms`/`restoreForms` keep what Lucy is typing. Give every input an `id`.
- After any change in `public/`, bump `VERSION` in `sw.js` and `APP_VERSION` in `app.js`.
- Don't add build tooling or a framework unless it clearly pays for itself.
- Later, not now: Swahili and Maa, more than one farm (hence `farms/{farmId}`), GitHub Action deploys.

## Local testing

`npm run emulators` then open http://127.0.0.1:5000. On localhost the app uses the emulators under project `demo-oleraha`, and `window.__oleraha.signInAs("email")` signs in without Google. Playwright is installed globally in the cloud container; `PLAYWRIGHT_DIR=/opt/node-tools node scripts/icons.mjs` regenerates icons.
