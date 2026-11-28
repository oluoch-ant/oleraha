# Oleraha Poultry

Farm book for Oleraha, a small Improved Kienyeji poultry farm. Lucy records the daily work on her phone; Anthony checks it from his phone and laptop.

Plain HTML, CSS and JavaScript. Records live in Cloud Firestore, sign-in is Google, hosting is Firebase Hosting, all on the free Spark plan. The app installs to the phone's home screen and keeps working without signal; entries sync when the signal returns.

## Set up Firebase (once, about ten minutes)

Do this signed in to Google as Lucy (luciarapendaoluoch@gmail.com), so the project belongs to the farm's account.

1. Go to https://console.firebase.google.com and click **Create a project**. Name it `Oleraha Poultry`. Turn Google Analytics **off**. Finish.
2. In the left menu open **Build → Firestore Database → Create database**. Choose location **africa-south1 (Johannesburg)** (this can't be changed later), choose **Production mode**, and create.
3. Open **Build → Authentication → Get started**. Under Sign-in method choose **Google**, switch it on, pick a support email, save.
4. Click the gear next to **Project Overview → Project settings**. Under **Your apps** click the web icon (`</>`), nickname `Oleraha web`, tick **Also set up Firebase Hosting**, register. Copy the `firebaseConfig` block it shows. Skip the rest of that wizard.
5. Paste the block into `public/firebase-config.js`, replacing the empty one there. Check that `projectId` matches `.firebaserc`; if the console gave the project a different id (for example `oleraha-poultry-1a2b3`), put that id in `.firebaserc` too.
6. Still in Project settings, open **Users and permissions** and add `oluoch@gmail.com` as **Owner**.
7. In **Authentication → Settings → Authorised domains**, make sure the hosting domain (`<project-id>.web.app`) is listed. It's added for you when you register the web app in step 4; add it by hand if it isn't there.

## Deploy from the laptop

Needs Node.js 20 or later.

```bash
npm install
```

```bash
npx firebase login
```

```bash
npx firebase deploy
```

That uploads `public/` and the security rules. The app is then at `https://<project-id>.web.app`. On first sign-in the app offers to load the starting records (pens, feed settings, the bag bought on 27 November 2026).

Lucy then opens that address in Chrome on her phone, signs in with her Google account, and chooses **Add to Home screen** from the browser menu.

## Automatic deploys

Every push to `main` deploys by itself through GitHub Actions (`.github/workflows/deploy.yml`), once GitHub holds a key for the project. To create the key, once, on the laptop:

```bash
npx firebase init hosting:github
```

Answer: repository `oluoch-ant/oleraha`; no build script; deploy on merge: yes; branch `main`. That creates a service account in the Firebase project and stores its key in the repository as the secret `FIREBASE_SERVICE_ACCOUNT_OLERAHA_POULTRY`. It also writes two workflow files of its own (`firebase-hosting-merge.yml` and `firebase-hosting-pull-request.yml`) and some "agent skills" files; delete all of those and discard its edits to `firebase.json` and `.firebaserc`. The key it creates can deploy Hosting only. The Firestore rules (the access list) change rarely and are deployed from the laptop:

```bash
npx firebase deploy --only firestore:rules
```

The run shows under the repository's **Actions** tab. After a deploy that changes `seed.js`, open the app and press **Setup → Load history** if it's offered.

## Letting someone else in

Only the Gmail addresses listed in `firestore.rules` can read or write. Add an address to the list there, then run:

```bash
npx firebase deploy --only firestore:rules
```

## Working on the code

| Command | What it does |
|---|---|
| `npm test` | Calculation tests (feed, counts, money, laying) |
| `npm run emulators` | Runs Auth, Firestore and Hosting locally at http://127.0.0.1:5000 with no real project |
| `npm run test:rules` | Security rules tests against the Firestore emulator |
| `npm run build` | Rebuilds `public/vendor/firebase.js` after changing the Firebase SDK version |

When the page runs on localhost it talks to the emulators under the demo project `demo-oleraha`, and `window.__oleraha.signInAs("email")` signs in without a Google popup.

After changing any file in `public/`, bump `VERSION` in `public/sw.js` and `APP_VERSION` in `public/app.js` so installed phones pick up the new version.
