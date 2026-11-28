// Pure calculations for the farm book. No Firebase, no DOM, so this file is
// tested with plain node:test (see tests/calc.test.mjs) and shared by the app
// and the seed data.

export const pad = n => String(n).padStart(2, "0");
export const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
export const parse = s => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const monthKey = s => String(s).slice(0, 7);
/** ISO date of the Monday on or before `s`. */
export function weekStart(s) {
  const d = parse(s); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return iso(d);
}

export const DEFAULT_SETTINGS = {
  startDate: "2026-09-01",   // first date records may carry
  bagKg: 50,                 // one bag of growers mash
  bagPrice: 3400,            // KES
  maizeKg: 30,               // crushed maize mixed into each bag
  mixDays: 6,                // days one bag's mix (bagKg + maizeKg) lasts
  lowDays: 2,                // warn when this many days of feed are left
  saleDate: "",              // planned sale of the Pen A cocks
  eggsOn: false              // switch on egg records when laying starts
};
export const withDefaults = s => Object.assign({}, DEFAULT_SETTINGS, s || {});

/* ---------- birds ---------- */
export function penCount(pen, flock) {
  let n = Number(pen.startCount) || 0;
  for (const e of flock) {
    const c = Number(e.count) || 0;
    if (e.penId === pen.id) {
      if (e.kind === "bought") n += c;
      else if (e.kind === "death" || e.kind === "sold" || e.kind === "moved") n -= c;
    }
    if (e.kind === "moved" && e.toPen === pen.id) n += c;
  }
  return Math.max(0, n);
}
export const totalBirds = (pens, flock) => pens.reduce((a, p) => a + penCount(p, flock), 0);
export function ageWeeks(pen, today) {
  if (!pen.hatchDate) return null;
  return Math.floor(daysBetween(pen.hatchDate, today) / 7);
}
export const hensTotal = pens => pens.reduce((a, p) => a + (Number(p.hens) || 0), 0);
/** Date the first hens reach 20 weeks, or null. */
export function firstLayDate(pens) {
  return pens.filter(p => p.hens && p.hatchDate).map(p => addDays(p.hatchDate, 140)).sort()[0] || null;
}

/* ---------- feed ---------- */
/** Daily use in kg: growers mash, maize and the mix together. */
export function feedRates(settings) {
  const s = withDefaults(settings);
  const days = Math.max(Number(s.mixDays) || 0, 0.5);
  const growers = (Number(s.bagKg) || 0) / days;
  const maize = (Number(s.maizeKg) || 0) / days;
  return { growers, maize, mix: growers + maize, days };
}

/**
 * Stock of one feed item today. Purchases add kg; stock checks reset the level
 * to what was counted; daily use is subtracted between events and up to today.
 * Never goes below zero.
 */
export function stockLevel(feed, item, ratePerDay, today) {
  const ev = feed
    .filter(f => f.item === item && (f.kind === "buy" || f.kind === "check") && f.date && f.date <= today)
    .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.kind === "check" ? 1 : -1));
  let kg = 0, last = null;
  for (const f of ev) {
    if (last) kg = Math.max(0, kg - ratePerDay * daysBetween(last, f.date));
    if (f.kind === "check") kg = Number(f.kg) || 0; else kg += Number(f.kg) || 0;
    last = f.date;
  }
  if (last) kg = Math.max(0, kg - ratePerDay * daysBetween(last, today));
  const days = ratePerDay ? kg / ratePerDay : 0;
  return { kg, days, rate: ratePerDay, any: ev.length > 0, last };
}

/** Feed status for an item: "none", "out", "low" or "ok". */
export function feedStatus(level, lowDays) {
  if (!level.any) return "none";
  if (level.days < 1) return "out";
  if (level.days <= lowDays) return "low";
  return "ok";
}

/* ---------- money ---------- */
export const INCOME_CATEGORIES = ["Bird sales", "Egg sales", "Manure", "Other income"];
export const COST_CATEGORIES = ["Feed", "Birds bought", "Vaccines and medicine", "Labour", "Equipment", "Transport", "Other cost"];
/** Categories Lucy can pick by hand; Feed, Bird sales and Birds bought come from the other tabs. */
export const MANUAL_COST_CATEGORIES = COST_CATEGORIES.filter(c => c !== "Feed" && c !== "Birds bought");
export const MANUAL_INCOME_CATEGORIES = INCOME_CATEGORIES.filter(c => c !== "Bird sales");

/** Every money movement, newest first: hand entries plus feed bought and birds sold or bought. */
export function moneyRows(money, feed, flock, penName) {
  const rows = money.map(m => ({ ...m, src: "money" }));
  for (const f of feed) if (f.kind === "buy" && Number(f.cost))
    rows.push({ id: f.id, src: "feed", date: f.date, dir: "out", category: "Feed", amount: Number(f.cost), note: feedLabel(f) });
  for (const e of flock) {
    if (e.kind === "sold" && Number(e.amount))
      rows.push({ id: e.id, src: "flock", date: e.date, dir: "in", category: "Bird sales", amount: Number(e.amount), note: `${e.count} birds from ${penName(e.penId)}` });
    if (e.kind === "bought" && Number(e.amount))
      rows.push({ id: e.id, src: "flock", date: e.date, dir: "out", category: "Birds bought", amount: Number(e.amount), note: `${e.count} birds into ${penName(e.penId)}` });
  }
  return rows.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
}
export function totals(rows, filter) {
  let i = 0, o = 0;
  for (const r of rows) if (!filter || filter(r)) { if (r.dir === "in") i += Number(r.amount) || 0; else o += Number(r.amount) || 0; }
  return { in: i, out: o, net: i - o };
}

export const FEED_ITEMS = { growers: "Growers mash", maize: "Crushed maize", other: "Other feed" };
export function feedLabel(f) {
  const item = FEED_ITEMS[f.item] || "Feed";
  if (f.kind === "check") return `Stock check: ${f.kg} kg ${item.toLowerCase()} left`;
  return `${f.bags ? f.bags + " × " : ""}${item}${f.kg ? " (" + f.kg + " kg)" : ""}${f.supplier ? " from " + f.supplier : ""}`;
}

/* ---------- eggs ---------- */
export function layingStats(eggs, hens, today) {
  const week = eggs.filter(e => e.date && daysBetween(e.date, today) < 7 && daysBetween(e.date, today) >= 0);
  const collected = week.reduce((a, e) => a + (Number(e.collected) || 0), 0);
  const daysRecorded = new Set(week.map(e => e.date)).size;
  const rate = hens && daysRecorded ? collected / daysRecorded / hens * 100 : null;
  return { collected, daysRecorded, rate };
}
