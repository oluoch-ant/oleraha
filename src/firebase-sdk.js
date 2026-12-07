// Everything the app needs from the Firebase SDK, in one place. esbuild bundles
// this file into public/vendor/firebase.js (see scripts/build.mjs) so the app
// loads the SDK from its own host and the service worker can cache it.
export { initializeApp } from "firebase/app";
export {
  getAuth, connectAuthEmulator, onAuthStateChanged, signOut,
  GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signInWithCredential
} from "firebase/auth";
export {
  initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, addDoc, setDoc, updateDoc, deleteDoc, onSnapshot, writeBatch, onSnapshotsInSync,
  query, where, orderBy, limit, documentId,
  serverTimestamp
} from "firebase/firestore";
export { getMessaging, getToken, deleteToken, isSupported as messagingSupported } from "firebase/messaging";
