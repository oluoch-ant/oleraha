// Firestore security rules tests. Run with the emulator:  npm run test:rules
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, collection, addDoc, getDocs } from "firebase/firestore";

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-oleraha",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 }
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), "farms/oleraha"), { name: "Oleraha Poultry", settings: { bagKg: 50 } });
    await setDoc(doc(ctx.firestore(), "farms/oleraha/pens/pen-a"), { name: "Pen A", startCount: 50 });
  });
});
after(async () => { await env.cleanup(); });

const as = (email, extra = {}) => env.authenticatedContext("uid-" + email, { email, email_verified: true, ...extra }).firestore();

test("Lucy can read and write everything under the farm", async () => {
  const db = as("luciarapendaoluoch@gmail.com");
  await assertSucceeds(getDoc(doc(db, "farms/oleraha")));
  await assertSucceeds(getDocs(collection(db, "farms/oleraha/pens")));
  await assertSucceeds(addDoc(collection(db, "farms/oleraha/flock"), { date: "2026-11-28", penId: "pen-a", kind: "death", count: 1 }));
  await assertSucceeds(setDoc(doc(db, "farms/oleraha"), { settings: { bagKg: 50, mixDays: 6 } }, { merge: true }));
  await assertSucceeds(setDoc(doc(db, "farms/oleraha/checklist/2026-11-28"), { feed: true }));
});

test("Anthony can read and write, whatever the letter case of the email", async () => {
  const db = as("Oluoch@gmail.com");
  await assertSucceeds(getDoc(doc(db, "farms/oleraha")));
  await assertSucceeds(addDoc(collection(db, "farms/oleraha/money"), { date: "2026-11-28", dir: "out", category: "Labour", amount: 500 }));
});

test("a signed-in stranger is refused", async () => {
  const db = as("someone.else@gmail.com");
  await assertFails(getDoc(doc(db, "farms/oleraha")));
  await assertFails(getDocs(collection(db, "farms/oleraha/pens")));
  await assertFails(addDoc(collection(db, "farms/oleraha/flock"), { kind: "death", count: 1 }));
  await assertFails(setDoc(doc(db, "farms/other"), { name: "Another farm" }));
});

test("an unverified email on the list is refused", async () => {
  const db = env.authenticatedContext("uid-x", { email: "oluoch@gmail.com", email_verified: false }).firestore();
  await assertFails(getDoc(doc(db, "farms/oleraha")));
});

test("nobody signed in is refused", async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, "farms/oleraha")));
  await assertFails(getDocs(collection(db, "farms/oleraha/feed")));
});
