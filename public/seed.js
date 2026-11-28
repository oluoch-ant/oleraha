// Starting records for Oleraha, as agreed with Anthony on 28 November 2026.
// Loaded by the app on first sign-in when the farm document doesn't exist yet,
// and by the emulator tests. All records sit under farms/{farmId}.
import { DEFAULT_SETTINGS } from "./calc.js";

export const SEED = {
  farm: {
    name: "Oleraha Poultry",
    breed: "Improved Kienyeji",
    settings: { ...DEFAULT_SETTINGS }
  },
  pens: [
    { id: "pen-a", name: "Pen A: cocks for sale", order: 1, startCount: 50, hens: 0, hatchDate: "",
      startDate: "2026-09-01", note: "Fattening for sale mid-to-late December into January" },
    { id: "pen-b", name: "Pen B: growers", order: 2, startCount: 146, hens: 111, hatchDate: "2026-08-18",
      startDate: "2026-09-01", note: "About 111 young hens and about 35 small cocks" }
  ],
  feed: [
    { id: "feed-2026-11-27", kind: "buy", date: "2026-11-27", item: "growers", bags: 1, kg: 50, cost: 3400, supplier: "" }
  ]
};

/** Writes the seed in one batch. `fb` is the bundled SDK, `db` the Firestore instance. */
export async function applySeed(fb, db, farmId) {
  const batch = fb.writeBatch(db);
  const farm = fb.doc(db, "farms", farmId);
  batch.set(farm, { ...SEED.farm, created: new Date().toISOString() });
  for (const p of SEED.pens) { const { id, ...data } = p; batch.set(fb.doc(farm, "pens", id), data); }
  for (const f of SEED.feed) { const { id, ...data } = f; batch.set(fb.doc(farm, "feed", id), { ...data, created: new Date().toISOString() }); }
  await batch.commit();
}
