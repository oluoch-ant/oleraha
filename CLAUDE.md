# CLAUDE.md

Farm records app for Oleraha, a small Improved Kienyeji poultry farm in Kenya. Owner: Anthony Oluoch. Day-to-day user: his sister Lucy, on her phone. British English, money shown as KSh, en-GB dates. Phone first, big touch targets.

## Layout

- `public/` is the whole app, served as-is by Firebase Hosting. No build step for app code.
  - `app.js` screens, events, Firestore listeners and writes. `calc.js` pure calculations (tested). `strings.js` every piece of screen text (for translation later). `seed.js` starting records. `xlsx.js` a small .xlsx writer for the backup (zip of XML, no library). `firebase-config.js` the console's config block. `sw.js` offline app shell.
  - `vendor/firebase.js` is the Firebase SDK bundled by `npm run build` from `src/firebase-sdk.js`. It's committed on purpose so deploy needs no build. Rebuild only when changing the SDK version or the list of exports.
- `firestore.rules` is the access list: Gmail addresses allowed in. One place, by design.
- `tests/calc.test.mjs` runs with `npm test`. `tests/rules/` needs the Firestore emulator (`npm run test:rules`).

## Data (all under `farms/oleraha`)

Farm doc: `name`, `historyVersion`, `settings` {startDate, bagKg, bagPrice, maizeKg, mixDays, lowDays, saleDate, eggsOn, checklist (lines; a trailing "(Mon, Wed, Fri)" limits the days), notes}. Subcollections: `pens` (`archived: true` keeps a pen for history only, e.g. the brooder), `flock`, `feed` (kinds `buy`, `check`, and `mix` {growersKg, maizeKg}: once batches are logged, growers and maize stock fall by batches and the mix rate is measured from the log, see `mixStats`), `money`, `eggs`, `health`, `checklist` (one doc per date: item keys from `itemKey(text)` plus `note`, the day's free-text note). `seed.js` holds the farm's history from Lucy's written diary (259 chicks on 8 Sep 2026, vaccinations, every feed bag, expenses, sale of 58, dated deaths, brooder, ICU) with fixed ids. Each record carries `since` (the version that added it; default 2); REMOVED and PATCHES are keyed by version. `applyHistory(fromVersion)` writes only what a farm at that version lacks and touches settings only on first load, so Lucy's edits survive. Setup offers it while `historyVersion` is behind `HISTORY_VERSION`; to ship more history, bump the version and add records with `since`, patches or removals under it. Field names are in the handoff's data model; `mixDays` replaced `daysPerBag` and `maizeKg` replaced `mixKg` once it was settled that the whole bag goes into an 80 kg mix that lasts 6 days.

## Look (quiet restyle, 8 Dec 2026)

Cream page, one deep green "ledger" block on Today (birds, days of growers, gold rule, feed and next-care lines), hairlines instead of cards, serif for headings and big figures (DM Serif Display) and DM Sans for text, both self-hosted in `public/fonts/` (OFL). Line icons are SVG symbols in index.html (`#i-*`), used by the tab bar and `thumb()`; no emoji. Alerts are one-line notes with a coloured dot. Checklist rows show the job's time on the right (parsed with `itemTime`) and a round animated tick. Motion: panels rise in, toasts slide, the birds figure counts up once per visit to Today (`countUp`), all off under prefers-reduced-motion. Haptics: `buzz()` on ticks and saves. Setup is behind the avatar (gear on the Setup tab). Twenty colour themes in `themes.js` (tokens only; names in `T.themeNames`), picked under Look on Setup, saved per phone in localStorage and applied by `applyTheme` before first paint; the four dark ones also soften the alert colours. Greetings ("Good morning, Lucia") from `USER_NAMES` in firebase-config.js and the hour.

## Rules of thumb

- Keep calculations in `calc.js` and add a test when touching them.
- Keep all user-visible text in `strings.js`.
- Writes aren't awaited; Firestore queues them offline. Don't block the UI on the network.
- `render()` replaces `#main` on every snapshot; `captureForms`/`restoreForms` keep what Lucy is typing. Give every input an `id`. History rows have Edit: `editing = {col, id}` prefills the matching form (`editRec`), the form carries `data-id`, and submit updates in place; `skipRestore` stops typed values leaking into a replaced form.
- After any change in `public/`, bump `VERSION` in `sw.js` and `APP_VERSION` in `app.js`.
- Don't add build tooling or a framework unless it clearly pays for itself.
- The business health report (`report()` in calc.js) sits collapsed at the top of Money, open on Today on Sundays, and shares as text. Anthony reads it weekly. Money is framed as cash in minus cash out, "still to recover per bird alive" and "cost per bird raised" (÷ birds arrived), never as profit: the live flock isn't valued and the first lot's hen sale is a note, not income.
- Reviewed 28 Nov 2026 by three cold reviewers (Lucy/usability, fact-check vs the diary, owner/engineer); their accepted fixes are in. Pen deletes are refused while a pen has birds or records; forms block double submits; the feed purchase form has no prefilled quantities on purpose.
- `findIssues()` in calc.js turns records that don't add up into questions on Today ("Things to check"): batch bigger than stock, odd stock counts, notes contradicting an entry, overdrawn pens, duplicates, done-but-future care items, sales or feed with no money, hens > birds, maize used but never recorded. Each has a stable id; "It's right" stores it in `farms/oleraha/flags/dismissed`. Add new checks there, with a test.
- Reminders: `scripts/reminders.mjs` runs every half hour from `.github/workflows/reminders.yml` with an Admin SDK key (secret `FIREBASE_SERVICE_ACCOUNT_REMINDERS`), reads the records with firebase-admin and sends web pushes through FCM to tokens in `farms/oleraha/devices` (one doc per phone, written by the Setup switch; needs `VAPID_KEY` in firebase-config.js). It reuses calc.js (`feedRates`, `stockLevel`, `checklistFor`, `itemTime`, `report`) so it says what the app says. What was sent per day is kept in `flags/reminders`. `sw.js` shows pushes and opens the app on tap; no FCM service-worker SDK.
- Farm summary (Claude): `scripts/insight.mjs` runs after the reminders in the same workflow (needs secret `ANTHROPIC_API_KEY`). It builds a JSON picture of the records with calc.js (`report`, `findIssues`, feed and flock of the last fortnight, due care, notes) and asks Claude Opus for a 150–230 word reading under four fixed headings. Runs on Sunday mornings and when the "Ask for a fresh summary" button writes `flags/insight {requested}`; results go to `farms/oleraha/insights/{stamp}` and a push says it's ready. The panel sits above Business health on Money (and on Sunday Today). `--dry-run` prints the prompt; `--force` ignores the schedule.
- Deploys: every push to `main` deploys Hosting through `.github/workflows/deploy.yml` (key from `firebase init hosting:github`, Hosting only). Firestore rules are deployed from Anthony's laptop when the access list changes.
- Later, not now: Swahili and Maa, more than one farm (hence `farms/{farmId}`).

## Local testing

`npm run emulators` then open http://127.0.0.1:5000. On localhost the app uses the emulators under project `demo-oleraha`, and `window.__oleraha.signInAs("email")` signs in without Google. The app icon (`public/icons/`, 8 Dec 2026) is a generated illustration Anthony supplied (rooster, hen, egg on green), cropped and sized with Pillow; `icon-1024.png` is the master. `scripts/icons.mjs` renders the old drawn SVG and is no longer used for the icon.
