// Starting records and history for Oleraha, from Anthony and Lucy, 28 November 2026.
// `applySeed` creates the farm on first sign-in. `applyHistory` writes the flock
// history, pens, notes and checklist with fixed document ids, so it can run on a
// farm that already exists (the Setup tab offers it once) without duplicating.
import { DEFAULT_SETTINGS, DEFAULT_CHECKLIST } from "./calc.js";

export const HISTORY_VERSION = 1;

export const FARM_NOTES = `Feeding: 8am growers mash mix; 2pm kales, about 5 to 8 kg, grown on the farm; 4pm growers mash mix. Kales were introduced at 5 weeks to improve the variety and nutritional value of the diet.

Mola Plus is mixed in the water on Monday, Wednesday and Friday. It has microbials that help gut health. KES 1,300 for 5 litres, which lasts about 2 months.

The ICU pen houses sick and injured birds.

The chicks had chick mash from arrival. At about 4 weeks it was mixed with growers mash for a few days, then growers only.`;

export const PENS = [
  { id: "brooder", name: "Brooder", order: 0, startCount: 0, hens: 0, hatchDate: "2026-09-07", startDate: "2026-09-08",
    note: "Day-old chicks, 8 September 2026. Emptied 29 October.", archived: true },
  { id: "pen-a", name: "Cocks for sale (Pen A)", order: 1, startCount: 0, hens: 0, hatchDate: "2026-09-07", startDate: "2026-10-29",
    note: "Fattening for sale mid-to-late December into January" },
  { id: "pen-b", name: "Hens and small cocks (Pen B)", order: 2, startCount: 0, hens: 109, hatchDate: "2026-09-07", startDate: "2026-10-29",
    note: "About 109 young hens and about 34 small cocks" },
  { id: "icu", name: "ICU: sick and injured", order: 3, startCount: 0, hens: 2, hatchDate: "2026-09-07", startDate: "2026-11-28",
    note: "Sick and injured birds. Move them back when they recover." }
];

export const FLOCK = [
  { id: "h-2026-09-08-arrived", date: "2026-09-08", penId: "brooder", kind: "bought", count: 259, toPen: null, amount: 28750,
    note: "Day-old chicks: 250 at KES 115 each, plus 9 free" },
  { id: "h-2026-10-21-sold", date: "2026-10-21", penId: "brooder", kind: "sold", count: 58, toPen: null, amount: 22900,
    note: "Sold at 6 weeks" },
  { id: "h-2026-10-29-move-a", date: "2026-10-29", penId: "brooder", kind: "moved", count: 50, toPen: "pen-a", amount: null,
    note: "Out of the brooder at 7 weeks" },
  { id: "h-2026-10-29-move-b", date: "2026-10-29", penId: "brooder", kind: "moved", count: 151, toPen: "pen-b", amount: null,
    note: "Out of the brooder at 7 weeks" },
  { id: "h-deaths-after-brooder", date: "2026-10-29", penId: "pen-b", kind: "death", count: 5, toPen: null, amount: null,
    note: "5 deaths after leaving the brooder; exact dates not recorded. 1 was deformed." },
  { id: "h-2026-11-28-icu", date: "2026-11-28", penId: "pen-b", kind: "moved", count: 3, toPen: "icu", amount: null,
    note: "2 hens and 1 cock in the ICU as at 28 November; moved earlier, date not recorded" }
];

export const NOTES = [
  { id: "h-note-arrival", date: "2026-09-08", penId: "brooder", kind: "Note", status: "done", name: "259 day-old chicks arrived. Chick mash from the start." },
  { id: "h-note-feed-switch", date: "2026-10-06", penId: "brooder", kind: "Note", status: "done", name: "About 4 weeks: chick mash mixed with growers mash for a few days, then growers only (dates approximate)." },
  { id: "h-note-kales", date: "2026-10-13", penId: "brooder", kind: "Note", status: "done", name: "5 weeks: kales introduced, for variety and nutrition." },
  { id: "h-note-brooder-out", date: "2026-10-29", penId: "pen-b", kind: "Note", status: "done", name: "Moved out of the brooder at 7 weeks into Pen A (cocks for sale) and Pen B." }
];

export const FEED = [
  { id: "feed-2026-11-27", kind: "buy", date: "2026-11-27", item: "growers", bags: 1, kg: 50, cost: 3400, supplier: "" }
];

export const SEED = { farm: { name: "Oleraha Poultry", breed: "Improved Kienyeji", settings: { ...DEFAULT_SETTINGS } } };

const stamp = () => new Date().toISOString();
function put(fb, batch, ref, data) { batch.set(ref, { ...data, created: stamp() }); }

/** Writes pens, history and notes into one batch. Safe to run again: fixed ids. */
function addHistory(fb, batch, farm) {
  for (const p of PENS) { const { id, ...d } = p; batch.set(fb.doc(farm, "pens", id), d); }
  for (const e of FLOCK) { const { id, ...d } = e; put(fb, batch, fb.doc(farm, "flock", id), d); }
  for (const n of NOTES) { const { id, ...d } = n; put(fb, batch, fb.doc(farm, "health", id), d); }
  for (const f of FEED) { const { id, ...d } = f; put(fb, batch, fb.doc(farm, "feed", id), d); }
  batch.set(farm, { historyVersion: HISTORY_VERSION, settings: { checklist: DEFAULT_CHECKLIST, notes: FARM_NOTES } }, { merge: true });
}

/** First run: create the farm, then the history. */
export async function applySeed(fb, db, farmId) {
  const farm = fb.doc(db, "farms", farmId);
  const batch = fb.writeBatch(db);
  batch.set(farm, { ...SEED.farm, created: stamp() });
  addHistory(fb, batch, farm);
  await batch.commit();
}

/** Existing farm: add the history and update the pens. */
export async function applyHistory(fb, db, farmId) {
  const farm = fb.doc(db, "farms", farmId);
  const batch = fb.writeBatch(db);
  addHistory(fb, batch, farm);
  await batch.commit();
}
