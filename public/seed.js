// Starting records and history for Oleraha, from Anthony and Lucy, 28 November 2026.
// `applySeed` creates the farm on first sign-in. `applyHistory` writes the flock
// history, pens, notes and checklist with fixed document ids, so it can run on a
// farm that already exists (the Setup tab offers it once) without duplicating.
import { DEFAULT_SETTINGS, DEFAULT_CHECKLIST } from "./calc.js";

export const HISTORY_VERSION = 4;

export const FARM_NOTES = `Feeding: 8am growers mash mix; 2pm kales, about 5 to 8 kg, grown on the farm; 4pm growers mash mix. Kales were introduced at 5 weeks to improve the variety and nutritional value of the diet.

Mola Plus is mixed in the water on Monday, Wednesday and Friday. It has microbials that help gut health. KSh 1,300 for 5 litres, which lasts about 2 months.

The ICU pen houses sick and injured birds.

The chicks had chick mash from arrival. From 9 October it was mixed with growers mash; growers only from 16 October. Maize germ mixed in from 3 November, crushed maize from 13 November.

From the bag log, a 50 kg bag of growers mash lasts about 5.3 days (10 bags from 10 October to 27 November).`;

// Pens. Everything arrived into the brooder, moved to Pen B on 7 October, and the
// 50 cocks were separated into Pen A on 10 November.
export const PENS = [
  { id: "brooder", name: "Brooder", order: 0, startCount: 0, hens: 0, hatchDate: "2026-09-07", startDate: "2026-09-08",
    note: "Day-old chicks, 8 September 2026. Emptied 7 October.", archived: true },
  { id: "pen-a", name: "Pen A: cocks for sale", order: 1, startCount: 0, hens: 0, hatchDate: "2026-09-07", startDate: "2026-11-10",
    note: "Fattening for sale mid-to-late December into January" },
  { id: "pen-b", name: "Pen B: hens and small cocks", order: 2, startCount: 0, hens: 109, hatchDate: "2026-09-07", startDate: "2026-10-07",
    note: "About 109 young hens and about 34 small cocks" },
  { id: "icu", name: "ICU: sick and injured", order: 3, startCount: 0, hens: 2, hatchDate: "2026-09-07", startDate: "2026-10-27",
    note: "Sick and injured birds. Move them back when they recover." }
];

// Flock movements, from Lucy's diary. 259 − 58 sold − 5 died = 196.
export const FLOCK = [
  { id: "h-2026-09-08-arrived", date: "2026-09-08", penId: "brooder", kind: "bought", count: 259, toPen: null, amount: 28750,
    note: "Day-old chicks from Kuku Farm: 250 at KSh 115 each, plus 9 free" },
  { id: "h-2026-10-07-brooder-out", date: "2026-10-07", penId: "brooder", kind: "moved", count: 259, toPen: "pen-b", amount: null,
    note: "Out of the brooder at 4 weeks" },
  { id: "h-2026-10-08-death", date: "2026-10-08", penId: "pen-b", kind: "death", count: 1, toPen: null, amount: null, note: "Deformed" },
  { id: "h-2026-10-21-death", date: "2026-10-21", penId: "pen-b", kind: "death", count: 1, toPen: null, amount: null, note: "Injured by the cage" },
  { id: "h-2026-10-26-sold", date: "2026-10-26", penId: "pen-b", kind: "sold", count: 58, toPen: null, amount: 22900,
    note: "Sold at 7 weeks: 50 at KSh 400, 6 at 350, 2 at 400. The sales page dates this 26 October; the diary 21 October." },
  { id: "h-2026-10-27-death", date: "2026-10-27", penId: "pen-b", kind: "death", count: 1, toPen: null, amount: null, note: "" },
  { id: "h-2026-10-27-icu", date: "2026-10-27", penId: "pen-b", kind: "moved", count: 2, toPen: "icu", amount: null, note: "Pecked by the others" },
  { id: "h-2026-11-10-cocks", date: "2026-11-10", penId: "pen-b", kind: "moved", count: 50, toPen: "pen-a", amount: null, note: "50 cocks separated for fattening" },
  { id: "h-2026-11-13-death", date: "2026-11-13", penId: "pen-b", kind: "death", count: 1, toPen: null, amount: null, note: "Eaten by the others" },
  { id: "h-2026-11-17-death", date: "2026-11-17", penId: "pen-b", kind: "death", count: 1, toPen: null, amount: null, note: "Eaten by the others" },
  { id: "h-2026-11-28-icu", date: "2026-11-28", penId: "pen-b", kind: "moved", count: 1, toPen: "icu", amount: null,
    note: "Third bird in the ICU as at 28 November (2 hens and 1 cock in all); moved earlier, date not recorded" }
];

// Vaccinations, treatments and diary notes.
const N = (id, date, penId, kind, name) => ({ id, date, penId, kind, status: "done", name });
export const NOTES = [
  N("h-note-arrival", "2026-09-08", "brooder", "Note", "259 day-old chicks from Kuku Farm. On chick start, liquid paraffin, Egocin and chick mash."),
  N("h-tx-2026-09-11", "2026-09-11", "brooder", "Treatment", "Amprolium"),
  N("h-vac-2026-09-16", "2026-09-16", "brooder", "Vaccination", "Newcastle, 1st dose. Egocin after. Last day of liquid paraffin."),
  N("h-note-2026-09-19", "2026-09-19", "brooder", "Note", "Started Mola Plus. Stopped chick start and Egocin."),
  N("h-vac-2026-09-23", "2026-09-23", "brooder", "Vaccination", "Gumboro, 1st dose"),
  N("h-vac-2026-09-30", "2026-09-30", "brooder", "Vaccination", "Newcastle, 2nd dose"),
  N("h-vac-2026-10-07", "2026-10-07", "brooder", "Vaccination", "Gumboro, 2nd dose"),
  N("h-note-brooder-out", "2026-10-07", "pen-b", "Note", "Moved out of the brooder at 4 weeks. Mola Plus."),
  N("h-note-2026-10-09", "2026-10-09", "pen-b", "Note", "Growers mash mixed with chick mash from today."),
  N("h-note-kales", "2026-10-13", "pen-b", "Note", "5 weeks: kales introduced, for variety and nutrition."),
  N("h-note-2026-10-16", "2026-10-16", "pen-b", "Note", "Growers mash alone from today."),
  N("h-vac-2026-10-20", "2026-10-20", "pen-b", "Vaccination", "Fowl pox. Mola Plus."),
  N("h-tx-2026-10-27", "2026-10-27", "pen-b", "Treatment", "Amprolium. 2 pecked birds put in the ICU."),
  N("h-note-2026-11-03", "2026-11-03", "pen-b", "Note", "Started mixing maize germ (jenga) into the feed."),
  N("h-dw-2026-11-10", "2026-11-10", "pen-b", "Deworming", "Dewormer, all birds. Mola Plus. 50 cocks separated into Pen A."),
  N("h-note-2026-11-13", "2026-11-13", "pen-b", "Note", "Egg shells given for calcium. Crushed maize introduced."),
  { ...N("h-note-first-lot-hens", "2026-09-07", "brooder", "Note", "25 hens from the first lot sold at KSh 600 (KSh 15,000) in September, day not recorded. The money paid for the first chick mash, Egocin and paraffin. Not counted in this lot's cash."), since: 3 }
];

// Feed bags, dated by when each was opened (Lucy's bag log). Chick mash bags cost
// KSh 3,800. Growers bags before 27 November are priced at 3,400, today's price;
// the book doesn't price them one by one.
const chick = d => ({ id: "h-feed-" + d + "-chick", kind: "buy", date: d, item: "chick", bags: 1, kg: null, cost: 3800, supplier: "" });
const growers = d => ({ id: "h-feed-" + d + "-growers", kind: "buy", date: d, item: "growers", bags: 1, kg: 50, cost: 3400, supplier: "", note: "Price assumed at 3,400" });
export const FEED = [
  { ...chick("2026-09-08"), note: "From the 4,800 bundle with chick start, Egocin and paraffin, bought 7 September", since: 3 },
  chick("2026-09-20"), chick("2026-09-25"), chick("2026-09-30"), chick("2026-10-05"),
  ...["2026-10-10", "2026-10-16", "2026-10-21", "2026-10-26", "2026-10-30", "2026-11-04", "2026-11-11", "2026-11-16", "2026-11-22"].map(growers),
  { id: "feed-2026-11-27", kind: "buy", date: "2026-11-27", item: "growers", bags: 1, kg: 50, cost: 3400, supplier: "" },
  { id: "h-feed-2026-11-03-part", kind: "buy", date: "2026-11-03", item: "growers", bags: null, kg: null, cost: 2250, supplier: "",
    note: "Part bag of growers mash, mixed with jenga. Date not recorded; placed when the maize germ mix began." }
];

// Money other than feed and birds, from the expense pages.
const M = (id, date, dir, category, amount, note) => ({ id, date, dir, category, amount, note });
export const MONEY = [
  M("h-money-2026-09-07-meds", "2026-09-07", "out", "Vaccines and medicine", 1000, "Chick start, Egocin, liquid paraffin (the 4,800 bundle less one bag of chick mash)"),
  M("h-money-2026-09-07-feeders", "2026-09-07", "out", "Equipment", 3000, "6 feeders at KSh 500. Date not recorded."),
  M("h-money-2026-09-08-charcoal", "2026-09-08", "out", "Other cost", 1100, "Charcoal for the brooder, 1st bag"),
  M("h-money-2026-09-11-amprolium", "2026-09-11", "out", "Vaccines and medicine", 400, "Amprolium, 2 sachets. Date from the diary."),
  M("h-money-2026-09-15-newcastle", "2026-09-15", "out", "Vaccines and medicine", 500, "Newcastle vaccine, 1st dose"),
  M("h-money-2026-09-15-paraffin", "2026-09-15", "out", "Vaccines and medicine", 200, "Liquid paraffin"),
  M("h-money-2026-09-15-mola", "2026-09-15", "out", "Vaccines and medicine", 1000, "Mola Plus"),
  M("h-money-2026-09-16-charcoal", "2026-09-16", "out", "Other cost", 1100, "Charcoal for the brooder, 2nd bag"),
  M("h-money-2026-09-23-gumboro", "2026-09-23", "out", "Vaccines and medicine", 1600, "Gumboro vaccine, both doses"),
  M("h-money-2026-09-30-newcastle", "2026-09-30", "out", "Vaccines and medicine", 500, "Newcastle vaccine, 2nd dose"),
  M("h-money-2026-10-20-fowlpox", "2026-10-20", "out", "Vaccines and medicine", 800, "Fowl pox vaccine")
];

// Records a later version removes, keyed by the version that removes them.
const REMOVED = {
  2: { flock: ["h-2026-10-21-sold", "h-2026-10-29-move-a", "h-2026-10-29-move-b", "h-deaths-after-brooder"], health: ["h-note-feed-switch"] },
  3: { feed: ["h-feed-2026-09-07-chick"], money: ["h-money-2026-09-07-hens"] }
};
// Fields a later version changes on records that already exist (merged, so other edits survive).
const PATCHES = {
  3: [
    { col: "farm", data: { breed: "Rainbow Rooster (Improved Kienyeji)" } },
    { col: "pens", id: "pen-a", data: { name: "Pen A: cocks for sale" } },
    { col: "pens", id: "pen-b", data: { name: "Pen B: hens and small cocks" } },
    { col: "flock", id: "h-2026-10-26-sold", data: { note: "Sold at 7 weeks: 50 at KSh 400, 6 at 350, 2 at 400. The sales page dates this 26 October; the diary 21 October." } },
    { col: "health", id: "h-note-brooder-out", data: { name: "Moved out of the brooder at 4 weeks. Mola Plus." } },
    { col: "health", id: "h-note-kales", data: { name: "5 weeks: kales introduced, for variety and nutrition." } },
    { col: "money", id: "h-money-2026-09-07-feeders", data: { note: "6 feeders at KSh 500. Date not recorded." } },
    { col: "money", id: "h-money-2026-09-11-amprolium", data: { note: "Amprolium, 2 sachets. Date from the diary." } }
  ],
  4: [   // money written as KSh rather than KES
    { col: "flock", id: "h-2026-09-08-arrived", data: { note: "Day-old chicks from Kuku Farm: 250 at KSh 115 each, plus 9 free" } },
    { col: "flock", id: "h-2026-10-26-sold", data: { note: "Sold at 7 weeks: 50 at KSh 400, 6 at 350, 2 at 400. The sales page dates this 26 October; the diary 21 October." } },
    { col: "health", id: "h-note-first-lot-hens", data: { name: "25 hens from the first lot sold at KSh 600 (KSh 15,000) in September, day not recorded. The money paid for the first chick mash, Egocin and paraffin. Not counted in this lot's cash." } },
    { col: "money", id: "h-money-2026-09-07-feeders", data: { note: "6 feeders at KSh 500. Date not recorded." } }
  ]
};

export const SEED = { farm: { name: "Oleraha Poultry", breed: "Rainbow Rooster (Improved Kienyeji)", settings: { ...DEFAULT_SETTINGS } } };

const stamp = () => new Date().toISOString();
function put(fb, batch, ref, data) { batch.set(ref, { ...data, created: stamp() }); }

/**
 * Writes what a farm at `fromVersion` is missing: records added since that
 * version (full writes), field patches (merged) and removals. Settings (checklist,
 * notes, feed rate) are written only the first time, so Lucy's edits survive.
 */
function addHistory(fb, batch, farm, fromVersion, current = {}) {
  const since = r => Number(r.since) || 2;
  const ref = (col, id) => col === "farm" ? farm : fb.doc(farm, col, id);
  const write = (col, rows, stampIt) => { for (const r of rows) if (since(r) > fromVersion) { const { id, since: _s, ...d } = r; batch.set(ref(col, id), stampIt ? { ...d, created: stamp() } : d); } };
  write("pens", PENS, false); write("flock", FLOCK, true); write("health", NOTES, true); write("feed", FEED, true); write("money", MONEY, true);
  for (const [v, cols] of Object.entries(REMOVED)) if (Number(v) > fromVersion) for (const [c, ids] of Object.entries(cols)) for (const id of ids) batch.delete(ref(c, id));
  for (const [v, patches] of Object.entries(PATCHES)) if (Number(v) > fromVersion) for (const p of patches) batch.set(ref(p.col, p.id), p.data, { merge: true });
  const farmData = { historyVersion: HISTORY_VERSION };
  if (fromVersion < 2) farmData.settings = { checklist: DEFAULT_CHECKLIST, notes: FARM_NOTES, mixDays: 5.3 };
  else if (fromVersion < 4 && typeof current.notes === "string" && current.notes.includes("KES")) farmData.settings = { notes: current.notes.replace(/\bKES\b/g, "KSh") };   // keeps Lucy's edits, only swaps the currency
  batch.set(farm, farmData, { merge: true });
}

/** First run: create the farm, then the history. */
export async function applySeed(fb, db, farmId) {
  const farm = fb.doc(db, "farms", farmId);
  const batch = fb.writeBatch(db);
  batch.set(farm, { ...SEED.farm, created: stamp() });
  addHistory(fb, batch, farm, 0);
  await batch.commit();
}

/** Existing farm at `fromVersion`: bring its history up to date. */
export async function applyHistory(fb, db, farmId, fromVersion = 0, current = {}) {
  const farm = fb.doc(db, "farms", farmId);
  const batch = fb.writeBatch(db);
  addHistory(fb, batch, farm, Number(fromVersion) || 0, current);
  await batch.commit();
}
