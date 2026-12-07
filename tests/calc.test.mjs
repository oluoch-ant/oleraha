import { test } from "node:test";
import assert from "node:assert/strict";
import * as C from "../public/calc.js";

const TODAY = "2026-11-28";
const penName = id => ({ "pen-a": "Pen A", "pen-b": "Pen B" })[id] || "pen";

test("dates: daysBetween, addDays, weekStart, monthKey", () => {
  assert.equal(C.daysBetween("2026-11-27", TODAY), 1);
  assert.equal(C.addDays(TODAY, 3), "2026-12-01");
  assert.equal(C.weekStart(TODAY), "2026-11-23");          // Saturday → Monday
  assert.equal(C.weekStart("2026-11-23"), "2026-11-23");   // Monday stays
  assert.equal(C.monthKey(TODAY), "2026-11");
});

test("pen count: start + bought − died − sold − moved out + moved in", () => {
  const pens = [{ id: "pen-a", startCount: 50 }, { id: "pen-b", startCount: 146 }];
  const flock = [
    { penId: "pen-b", kind: "death", count: 3 },
    { penId: "pen-a", kind: "sold", count: 10, amount: 12000 },
    { penId: "pen-b", kind: "moved", count: 5, toPen: "pen-a" },
    { penId: "pen-a", kind: "bought", count: 2 }
  ];
  assert.equal(C.penCount(pens[0], flock), 50 - 10 + 5 + 2);
  assert.equal(C.penCount(pens[1], flock), 146 - 3 - 5);
  assert.equal(C.totalBirds(pens, flock), 185);
  assert.equal(C.penCount({ id: "x", startCount: 2 }, [{ penId: "x", kind: "death", count: 5 }]), 0, "never below zero");
});

test("age in weeks and first laying date", () => {
  const penB = { id: "pen-b", hens: 111, hatchDate: "2026-08-18" };
  assert.equal(C.ageWeeks(penB, "2026-11-24"), 14);
  assert.equal(C.ageWeeks({ id: "pen-a" }, TODAY), null);
  assert.equal(C.firstLayDate([penB, { id: "pen-a", hens: 0 }]), "2027-01-05");
});

test("feed rates: the whole bag goes into the mix, so bag and mix last the same days", () => {
  const r = C.feedRates({ bagKg: 50, maizeKg: 30, mixDays: 6 });
  assert.ok(Math.abs(r.growers - 50 / 6) < 1e-9);
  assert.ok(Math.abs(r.maize - 5) < 1e-9);
  assert.ok(Math.abs(r.mix - 80 / 6) < 1e-9);
});

test("stock level: purchases add, checks reset, daily use subtracts, never negative", () => {
  const rate = 50 / 6;
  const feed = [{ kind: "buy", item: "growers", date: "2026-11-27", kg: 50 }];
  const a = C.stockLevel(feed, "growers", rate, TODAY);
  assert.ok(Math.abs(a.kg - (50 - rate)) < 1e-9);
  assert.ok(Math.abs(a.days - 5) < 1e-9);
  assert.equal(a.any, true);

  const withCheck = [...feed, { kind: "check", item: "growers", date: TODAY, kg: 30 }];
  assert.equal(C.stockLevel(withCheck, "growers", rate, TODAY).kg, 30, "a stock check resets the level");
  const checkThenBuy = [{ kind: "check", item: "growers", date: TODAY, kg: 20 }, { kind: "buy", item: "growers", date: TODAY, kg: 50 }];
  assert.equal(C.stockLevel(checkThenBuy, "growers", rate, TODAY).kg, 70, "a check on the same day counts before the purchase");

  const old = [{ kind: "buy", item: "growers", date: "2026-11-01", kg: 50 }];
  assert.equal(C.stockLevel(old, "growers", rate, TODAY).kg, 0, "runs down to zero, not below");

  assert.equal(C.stockLevel(feed, "maize", 5, TODAY).any, false, "maize not recorded");
  const future = [{ kind: "buy", item: "growers", date: "2026-12-01", kg: 50 }];
  assert.equal(C.stockLevel(future, "growers", rate, TODAY).any, false, "future purchases don't count yet");
});

test("feed status thresholds", () => {
  assert.equal(C.feedStatus({ any: false, days: 0 }, 2), "none");
  assert.equal(C.feedStatus({ any: true, days: 0.5 }, 2), "out");
  assert.equal(C.feedStatus({ any: true, days: 2 }, 2), "low");
  assert.equal(C.feedStatus({ any: true, days: 5 }, 2), "ok");
});

test("money rows pull in feed bought and birds sold or bought, newest first", () => {
  const money = [{ id: "m1", date: "2026-11-20", dir: "out", category: "Labour", amount: 1000 }];
  const feed = [{ id: "f1", kind: "buy", item: "growers", date: "2026-11-27", kg: 50, bags: 1, cost: 3400 }, { id: "f2", kind: "check", item: "growers", date: "2026-11-28", kg: 40 }];
  const flock = [{ id: "s1", kind: "sold", penId: "pen-a", count: 10, amount: 12000, date: "2026-11-25" }, { id: "b1", kind: "bought", penId: "pen-b", count: 2, amount: 800, date: "2026-11-10" }];
  const rows = C.moneyRows(money, feed, flock, penName);
  assert.deepEqual(rows.map(r => r.id), ["f1", "s1", "m1", "b1"]);
  assert.equal(rows[0].category, "Feed");
  assert.equal(rows[1].note, "10 birds from Pen A");
  const t = C.totals(rows);
  assert.deepEqual(t, { in: 12000, out: 3400 + 1000 + 800, net: 12000 - 5200 });
  assert.deepEqual(C.totals(rows, r => C.monthKey(r.date) === "2026-11" && r.date >= "2026-11-23"), { in: 12000, out: 3400, net: 8600 });
});

test("laying rate = eggs in last 7 days ÷ days recorded ÷ hens", () => {
  const eggs = [{ date: "2026-11-28", collected: 60 }, { date: "2026-11-27", collected: 50 }, { date: "2026-11-10", collected: 99 }];
  const s = C.layingStats(eggs, 100, TODAY);
  assert.equal(s.collected, 110);
  assert.equal(s.daysRecorded, 2);
  assert.ok(Math.abs(s.rate - 55) < 1e-9);
  assert.equal(C.layingStats([], 100, TODAY).rate, null);
});

test("feed labels", () => {
  assert.equal(C.feedLabel({ kind: "buy", item: "growers", bags: 1, kg: 50 }), "1 × Growers mash (50 kg)");
  assert.equal(C.feedLabel({ kind: "check", item: "maize", kg: 12 }), "Stock check: 12 kg crushed maize left");
});

test("checklist lines: days in brackets, stable keys, eggs when laying", () => {
  assert.deepEqual(C.parseChecklistLine("Mola Plus in the water (Mon, Wed, Fri)"), { text: "Mola Plus in the water", days: [1, 3, 5], label: "Mon, Wed, Fri" });
  assert.deepEqual(C.parseChecklistLine("Fresh water"), { text: "Fresh water", days: null });
  assert.deepEqual(C.parseChecklistLine("Kales (5 to 8 kg)"), { text: "Kales (5 to 8 kg)", days: null }, "brackets without day names stay in the text");
  const mon = C.checklistFor({}, "2026-11-30"), sun = C.checklistFor({}, "2026-11-29");
  assert.equal(mon.length, 6); assert.equal(sun.length, 5); assert.equal(C.checklistFor({}, "2026-12-01").length, 6, "Tuesday adds the weekly note, no Mola Plus");
  assert.equal(C.checklistFor({ eggsOn: true }, "2026-11-29").at(-1).key, "eggs");
  assert.equal(C.itemKey("Fresh water"), C.itemKey("Fresh water"));
  assert.equal(C.checklistFor({ checklist: ["Only this"] }, "2026-11-30").length, 1);
});

test("report: flock totals, mortality, money and checklist days", () => {
  const S = {
    settings: { bagKg: 50, bagPrice: 3400, maizeKg: 30, mixDays: 6, saleDate: "2026-12-20" },
    pens: [{ id: "br", startCount: 259, archived: true, hatchDate: "2026-09-07" }, { id: "a", startCount: 0, hatchDate: "2026-09-07" }, { id: "b", startCount: 0, hens: 109, hatchDate: "2026-09-07" }],
    flock: [
      { kind: "bought", penId: "br", count: 0, amount: 28750, date: "2026-09-08" },
      { kind: "sold", penId: "br", count: 58, amount: 22900, date: "2026-10-21" },
      { kind: "moved", penId: "br", toPen: "a", count: 50, date: "2026-10-29" },
      { kind: "moved", penId: "br", toPen: "b", count: 151, date: "2026-10-29" },
      { kind: "death", penId: "b", count: 5, date: "2026-10-29" }
    ],
    feed: [{ kind: "buy", item: "growers", date: "2026-11-27", kg: 50, cost: 3400 }],
    money: [], eggs: [], health: [{ status: "due", date: "2026-12-02", name: "Newcastle" }],
    checklistDocs: { "2026-11-28": { ...Object.fromEntries(C.checklistFor({}, "2026-11-28").map(i => [i.key, true])), note: "All well, windy afternoon" } }
  };
  const r = C.report(S, TODAY, () => "pen");
  assert.equal(r.arrived, 259); assert.equal(r.sold, 58); assert.equal(r.died, 5); assert.equal(r.alive, 196);
  assert.ok(Math.abs(r.mortality - 5 / 259 * 100) < 1e-9);
  assert.equal(r.ageWeeks, 11);
  assert.equal(r.daysToSale, 22);
  assert.equal(r.money.all.in, 22900); assert.equal(r.money.all.out, 28750 + 3400);
  assert.ok(Math.abs(r.money.perBirdSold - 22900 / 58) < 1e-9);
  assert.equal(r.money.byCategory["Birds bought"], 28750);
  assert.equal(r.money.byCategory["Bird sales"], undefined, "income isn't spending");
  assert.equal(r.daysComplete, 1); assert.equal(r.daysRecorded, 1, "only days with a checklist record count");
  assert.ok(Math.abs(r.money.costPerBirdRaised - (28750 + 3400) / 259) < 1e-9);
  assert.ok(Math.abs(r.money.toRecoverPerBird - (28750 + 3400 - 22900) / 196) < 1e-9);
  assert.equal(r.due.length, 1);
  assert.deepEqual(r.notesThisWeek.map(n => n.name), ["All well, windy afternoon"], "the daily note joins the week's notes");
  assert.equal(r.pens.length, 2, "archived brooder left out");
  assert.equal(r.firstLay, "2027-01-25");
});

test("mixing log: ratio, rate, mix on hand, and stock falls by batches once logged", () => {
  const rate = 50 / 6;
  const feed = [
    { kind: "buy", item: "growers", date: "2026-11-20", kg: 50 },
    { kind: "buy", item: "maize", date: "2026-11-20", kg: 40 },
    { kind: "mix", item: "mix", date: "2026-11-22", growersKg: 30, maizeKg: 10 },
    { kind: "mix", item: "mix", date: "2026-11-25", growersKg: 30, maizeKg: 10 }
  ];
  const m = C.mixStats(feed);
  assert.equal(m.count, 2); assert.equal(m.growersShare, 0.75); assert.equal(m.lastKg, 40);
  assert.ok(Math.abs(m.ratePerDay - 40 / 3) < 1e-9, "40 kg lasted 3 days");
  assert.equal(m.daysPerBatch, 3);
  const r = C.feedRates({ bagKg: 50, maizeKg: 30, mixDays: 6 }, feed);
  assert.equal(r.measured, true); assert.ok(Math.abs(r.growers - 10) < 1e-9); assert.ok(Math.abs(r.maize - 10 / 3) < 1e-9);
  // growers: 50 bought 20 Nov, daily rate until the first batch on 22 Nov (2 days × 8.33), then 30 + 30 out by batches
  const g = C.stockLevel(feed, "growers", rate, TODAY);
  assert.ok(Math.abs(g.kg - Math.max(0, 50 - 2 * rate - 60)) < 1e-9); assert.equal(g.byBatches, true);
  const mz = C.stockLevel(feed, "maize", 5, TODAY);
  assert.ok(Math.abs(mz.kg - (40 - 2 * 5 - 20)) < 1e-9);
  // mix on hand: 40 made 25 Nov, 3 days to 28 Nov at 13.3/day → 0
  assert.equal(C.mixLevel(feed, r.mix, TODAY).kg, 0);
  assert.ok(Math.abs(C.mixLevel(feed, r.mix, "2026-11-26").kg - (40 - 40 / 3)) < 1e-9);
  // Same day: mix first, then the stock check counts what's left, then a purchase
  const sameDay = [
    { kind: "buy", item: "growers", date: "2026-11-27", kg: 50 },
    { kind: "mix", item: "mix", date: "2026-11-27", growersKg: 30, maizeKg: 10 },
    { kind: "check", item: "growers", date: "2026-11-28", kg: 20 },
    { kind: "mix", item: "mix", date: "2026-11-28", growersKg: 30, maizeKg: 10 }
  ];
  assert.equal(C.stockLevel(sameDay, "growers", rate, "2026-11-28").kg, 20, "a check on the day of a batch is what's left after it");
  assert.equal(C.stockLevel([...sameDay, { kind: "buy", item: "growers", date: "2026-11-28", kg: 50 }], "growers", rate, "2026-11-28").kg, 70, "and a purchase that day still adds");
  assert.equal(C.mixStats([]), null);
  assert.equal(C.feedRates({ bagKg: 50, maizeKg: 30, mixDays: 6 }, [feed[2]]).measured, false, "one batch gives no rate");
  assert.equal(C.feedLabel(feed[2]), "Mixed 30 kg growers + 10 kg maize = 40 kg");
});

test("things to check: contradictions, overdrawn pens, duplicates, future done, shortfalls", () => {
  const penName = id => ({ "a": "Pen A", "b": "Pen B" })[id] || id;
  const S = {
    settings: { bagKg: 50, maizeKg: 30, mixDays: 6 },
    pens: [{ id: "a", name: "Pen A", startCount: 3, hens: 0 }, { id: "b", name: "Pen B", startCount: 10, hens: 12 }],
    flock: [
      { id: "f1", date: "2026-11-02", penId: "a", kind: "death", count: 2, note: "Sold to a neighbour", created: "1" },
      { id: "f2", date: "2026-11-05", penId: "a", kind: "death", count: 5, note: "", created: "2" },
      { id: "f3", date: "2026-11-06", penId: "b", kind: "sold", count: 1, amount: null, created: "3" },
      { id: "f4", date: "2026-11-07", penId: "b", kind: "death", count: 1, created: "4" },
      { id: "f5", date: "2026-11-07", penId: "b", kind: "death", count: 1, created: "5" }
    ],
    feed: [
      { id: "g1", kind: "buy", item: "growers", date: "2026-11-25", kg: 50, cost: 3400 },
      { id: "c1", kind: "check", item: "growers", date: "2026-11-27", kg: 20 },
      { id: "m1", kind: "mix", item: "mix", date: "2026-11-28", growersKg: 30, maizeKg: 10 },
      { id: "g2", kind: "buy", item: "growers", date: "2026-11-20", kg: 50, cost: null }
    ],
    money: [{ id: "x1", date: "2026-10-16", category: "Equipment", amount: 3000, created: "1" }, { id: "x2", date: "2026-10-16", category: "Equipment", amount: 3000, created: "2" }],
    eggs: [], health: [{ id: "h1", date: "2026-12-08", status: "done", name: "To give DCP" }], checklistDocs: {}
  };
  const ids = C.findIssues(S, TODAY, penName).map(i => i.id);
  for (const want of ["note:f1", "over:f2", "noamount:f3", "dup:flock:f5", "dup:money:x2", "future:h1", "short:growers:m1", "maize:none", "hens:b", "nocost:g2"])
    assert.ok(ids.includes(want), "expected " + want + " in " + ids.join(", "));
  assert.ok(!ids.includes("over:f3"), "only the first overdraw per pen is flagged");
  assert.equal(C.findIssues(S, TODAY, penName, { "note:f1": true }).some(i => i.id === "note:f1"), false, "dismissed items stay hidden");
  const future = C.findIssues(S, TODAY, penName).find(i => i.id === "future:h1");
  assert.deepEqual(future.action, { type: "update", col: "health", id: "h1", data: { status: "due" }, label: "Make it due" });
  // Lucy's case: count after mixing on the same day is not a shortfall
  const clean = { ...S, flock: [], money: [], health: [], pens: [], feed: [
    { id: "g1", kind: "buy", item: "growers", date: "2026-11-27", kg: 50, cost: 3400 },
    { id: "m0", kind: "mix", item: "mix", date: "2026-11-28", growersKg: 30, maizeKg: 10 },
    { id: "c1", kind: "check", item: "growers", date: "2026-11-28", kg: 20 },
    { id: "mz", kind: "check", item: "maize", date: "2026-11-28", kg: 30 }
  ] };
  assert.deepEqual(C.findIssues(clean, TODAY, penName), []);
});

test("checklist times are read from the start of the line", () => {
  assert.equal(C.itemTime("8am: growers mash mix in all pens"), 8 * 60);
  assert.equal(C.itemTime("2pm: kales, about 5 to 8 kg"), 14 * 60);
  assert.equal(C.itemTime("4:30pm feed"), 16 * 60 + 30);
  assert.equal(C.itemTime("14:00 feed"), 14 * 60);
  assert.equal(C.itemTime("12am water"), 0);
  assert.equal(C.itemTime("Fresh water in all pens"), null);
  assert.equal(C.itemTime("2 bags of maize"), null);
});
