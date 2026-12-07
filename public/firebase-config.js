// Firebase project settings.
//
// Paste the firebaseConfig block from the Firebase console here:
//   Project settings → General → Your apps → Web app → SDK setup and configuration.
// These values are not secret; access is controlled by firestore.rules.
export const firebaseConfig = {
  apiKey: "AIzaSyA5YZgceAEYvyBaVYl8UM_Wlg-FY99la7U",
  authDomain: "oleraha-poultry.firebaseapp.com",
  projectId: "oleraha-poultry",
  storageBucket: "oleraha-poultry.firebasestorage.app",
  messagingSenderId: "389836122576",
  appId: "1:389836122576:web:98eab2a7c5b1ff75d771d5"
};

// All records sit under farms/{FARM_ID}. One farm for now.
export const FARM_ID = "oleraha";

// When the page is served by `firebase emulators:start` (localhost), talk to
// the local emulators under the demo project instead of the real one.
export const USE_EMULATORS = ["localhost", "127.0.0.1"].includes(location.hostname);
export const EMULATOR_PROJECT = "demo-oleraha";

// How the app greets each account. Anyone else gets their Google first name.
export const USER_NAMES = {
  "oluoch@gmail.com": "Anthony",
  "luciarapendaoluoch@gmail.com": "Lucia"
};

// Web Push certificate (public key) for reminders. Firebase console → Project
// settings → Cloud Messaging → Web Push certificates → Generate key pair.
// Leave empty and the Reminders switch stays hidden.
export const VAPID_KEY = "BDdozq8-xfeYp2qU_rRGsXxG37hEsVGSPUg9BkbSFv8QLJrDhh55_94jX_FRyyT-MuSIvyIMtiSs8yi3M-zDsfc";
