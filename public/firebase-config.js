// Firebase project settings.
//
// Paste the firebaseConfig block from the Firebase console here:
//   Project settings → General → Your apps → Web app → SDK setup and configuration.
// These values are not secret; access is controlled by firestore.rules.
export const firebaseConfig = {
  apiKey: "",
  authDomain: "oleraha-poultry.firebaseapp.com",
  projectId: "oleraha-poultry",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

// All records sit under farms/{FARM_ID}. One farm for now.
export const FARM_ID = "oleraha";

// When the page is served by `firebase emulators:start` (localhost), talk to
// the local emulators under the demo project instead of the real one.
export const USE_EMULATORS = ["localhost", "127.0.0.1"].includes(location.hostname);
export const EMULATOR_PROJECT = "demo-oleraha";
