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
