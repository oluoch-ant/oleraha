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
  eggsOn: false,             // switch on egg records when laying starts
  checklist: null,           // daily checklist lines; null means DEFAULT_CHECKLIST
  notes: ""                  // farm notes: routines and the reasons behind them
};
export const DEFAULT_CHECKLIST = [
  "8am: growers mash mix in all pens",
  "Fresh water in all pens",
  "2pm: kales, about 5 to 8 kg",
  "4pm: growers mash mix in all pens",
  "Check for sick or weak birds; move any to the ICU",
  "Mola Plus in the water (Mon, Wed, Fri)",
  "Weekly note: how is the flock? Write it under Care (Tue)"
];
const DAY_NAMES = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
/** One checklist line → {text, days}. Days come from a trailing "(Mon, Wed, Fri)"; null means every day. */
export function parseChecklistLine(line) {
  const m = String(line).trim().match(/^(.*?)\s*\(([^()]*)\)\s*$/);
  if (!m) return { text: String(line).trim(), days: null };
  const days = m[2].split(/[,\s/]+/).map(w => DAY_NAMES.indexOf(w.slice(0, 3).toLowerCase())).filter(d => d >= 0);
  return days.length ? { text: m[1].trim(), days, label: m[2].trim() } : { text: String(line).trim(), days: null };
}
/** Stable key for a checklist item, so ticks survive small edits to the list order. */
export function itemKey(text) { let h = 0; for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return "i" + h.toString(36); }
/** The checklist items that apply on a given date. */
export function checklistFor(settings, dateIso) {
  const s = withDefaults(settings);
  const lines = Array.isArray(s.checklist) && s.checklist.length ? s.checklist : DEFAULT_CHECKLIST;
  const dow = parse(dateIso).getDay();
  const items = lines.map(parseChecklistLine).filter(i => i.text && (!i.days || i.days.includes(dow))).map(i => ({ key: itemKey(i.text), text: i.text, label: i.label }));
  if (s.eggsOn) items.push({ key: "eggs", text: "Collect and record eggs" });
  return items;
}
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
/** Pens still in use (the brooder is kept for history but archived). */
export const activePens = pens => pens.filter(p => !p.archived);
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
export function feedRates(settings, feed) {
  const s = withDefaults(settings);
  const days = Math.max(Number(s.mixDays) || 0, 0.5);
  let growers = (Number(s.bagKg) || 0) / days;
  let maize = (Number(s.maizeKg) || 0) / days;
  let mix = growers + maize, measured = false;
  const m = feed ? mixStats(feed) : null;
  if (m && m.ratePerDay) {
    // Measured from the mixing log: how fast the mix goes, split by the ratio actually mixed.
    mix = m.ratePerDay; growers = mix * m.growersShare; maize = mix * (1 - m.growersShare); measured = true;
  }
  return { growers, maize, mix, days, measured, mixStats: m };
}

/** The mixing log, oldest first. */
export const mixes = feed => feed.filter(f => f.kind === "mix" && f.date).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const mixKg = f => (Number(f.growersKg) || 0) + (Number(f.maizeKg) || 0);

/**
 * What the mixing log says: the ratio used, and how many kg of mix a day the
 * birds get through (kg mixed before the latest batch ÷ days from the first
 * batch to the latest). Needs two batches for a rate.
 */
export function mixStats(feed) {
  const ms = mixes(feed);
  if (!ms.length) return null;
  const totalG = ms.reduce((a, f) => a + (Number(f.growersKg) || 0), 0), total = ms.reduce((a, f) => a + mixKg(f), 0);
  const last = ms[ms.length - 1];
  let ratePerDay = null, daysPerBatch = null;
  if (ms.length >= 2) {
    const span = daysBetween(ms[0].date, last.date);
    const before = total - mixKg(last);
    if (span > 0 && before > 0) { ratePerDay = before / span; daysPerBatch = span / (ms.length - 1); }
  }
  return { count: ms.length, first: ms[0].date, last, lastKg: mixKg(last), growersShare: total ? totalG / total : 0, ratePerDay, daysPerBatch, totalKg: total };
}

/** Mix on hand: batches add, the daily rate takes away. */
export function mixLevel(feed, ratePerDay, today) {
  const ms = mixes(feed).filter(f => f.date <= today);
  let kg = 0, last = null;
  for (const f of ms) { if (last) kg = Math.max(0, kg - ratePerDay * daysBetween(last, f.date)); kg += mixKg(f); last = f.date; }
  if (last) kg = Math.max(0, kg - ratePerDay * daysBetween(last, today));
  return { kg, days: ratePerDay ? kg / ratePerDay : 0, any: ms.length > 0, last };
}

/**
 * Stock of one feed item today. Purchases add kg; stock checks reset the level
 * to what was counted; daily use is subtracted between events and up to today.
 * Never goes below zero.
 */
export function stockLevel(feed, item, ratePerDay, today) {
  // Once batches are logged (growers and maize only), stock falls by what goes
  // into each batch; before the first logged batch it falls by the daily rate.
  const mixFrom = (item === "growers" || item === "maize") ? (mixes(feed)[0] || {}).date || null : null;
  // Same day: a batch is mixed first, then what's left is counted, then any purchase is added.
  const order = { mix: 0, check: 1, buy: 2 };
  const ev = feed
    .filter(f => f.date && f.date <= today && ((f.item === item && (f.kind === "buy" || f.kind === "check")) || (mixFrom && f.kind === "mix")))
    .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : order[a.kind] - order[b.kind]);
  let kg = 0, last = null;
  const drain = (from, to) => {   // daily use between two dates, only before the batches take over
    const end = mixFrom && mixFrom < to ? (mixFrom > from ? mixFrom : from) : to;
    return ratePerDay * Math.max(0, daysBetween(from, end));
  };
  for (const f of ev) {
    if (last) kg = Math.max(0, kg - drain(last, f.date));
    if (f.kind === "check") kg = Number(f.kg) || 0;
    else if (f.kind === "buy") kg += Number(f.kg) || 0;
    else kg = Math.max(0, kg - (Number(item === "growers" ? f.growersKg : f.maizeKg) || 0));
    last = f.date;
  }
  if (last) kg = Math.max(0, kg - drain(last, today));
  const days = ratePerDay ? kg / ratePerDay : 0;
  return { kg, days, rate: ratePerDay, any: ev.some(f => f.kind !== "mix"), last, byBatches: !!mixFrom };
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

export const FEED_ITEMS = { growers: "Growers mash", maize: "Crushed maize", chick: "Chick mash", greens: "Kales or other greens", other: "Other feed" };
export function feedLabel(f) {
  const item = FEED_ITEMS[f.item] || "Feed";
  if (f.kind === "check") return `Stock check: ${f.kg} kg ${item.toLowerCase()} left${f.note ? " · " + f.note : ""}`;
  if (f.kind === "mix") return `Mixed ${Number(f.growersKg) || 0} kg growers + ${Number(f.maizeKg) || 0} kg maize = ${mixKg(f)} kg${f.note ? " · " + f.note : ""}`;
  return `${f.bags ? f.bags + " × " : ""}${item}${f.kg ? " (" + f.kg + " kg)" : ""}${f.supplier ? " from " + f.supplier : ""}${f.note ? " · " + f.note : ""}`;
}

/* ---------- eggs ---------- */
export function layingStats(eggs, hens, today) {
  const week = eggs.filter(e => e.date && daysBetween(e.date, today) < 7 && daysBetween(e.date, today) >= 0);
  const collected = week.reduce((a, e) => a + (Number(e.collected) || 0), 0);
  const daysRecorded = new Set(week.map(e => e.date)).size;
  const rate = hens && daysRecorded ? collected / daysRecorded / hens * 100 : null;
  return { collected, daysRecorded, rate };
}

/* ---------- business health report ---------- */
/**
 * Everything the weekly summary needs, computed from the records.
 * `S` holds pens, flock, feed, money, eggs, health, checklistDocs ({date: {key: bool}}) and settings.
 */
export function report(S, today, penName) {
  const st = withDefaults(S.settings);
  const pens = S.pens, flock = S.flock;
  const sum = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
  const arrived = sum(pens, p => p.startCount) + sum(flock.filter(e => e.kind === "bought"), e => e.count);
  const sold = sum(flock.filter(e => e.kind === "sold"), e => e.count);
  const died = sum(flock.filter(e => e.kind === "death"), e => e.count);
  const alive = totalBirds(pens, flock);
  const weekFrom = weekStart(today), monthFrom = monthKey(today);
  const inWeek = e => e.date >= weekFrom && e.date <= today;
  const rows = moneyRows(S.money, S.feed, flock, penName);
  const all = totals(rows), week = totals(rows, inWeek), month = totals(rows, r => monthKey(r.date) === monthFrom);
  const byCategory = {};
  for (const r of rows) if (r.dir === "out") byCategory[r.category] = (byCategory[r.category] || 0) + (Number(r.amount) || 0);
  const salesRevenue = sum(flock.filter(e => e.kind === "sold"), e => e.amount);
  const rates = feedRates(st, S.feed);
  const growers = stockLevel(S.feed, "growers", rates.growers, today);
  const maize = stockLevel(S.feed, "maize", rates.maize, today);
  const feedCostPerDay = rates.growers * (st.bagPrice / Math.max(st.bagKg, 1));   // growers only; maize price isn't recorded
  const mix = mixLevel(S.feed, rates.mix, today);
  const hens = hensTotal(activePens(pens));
  const ages = activePens(pens).map(p => ageWeeks(p, today)).filter(w => w != null);
  const due = S.health.filter(h => h.status === "due").sort((a, b) => a.date < b.date ? -1 : 1);
  const days = []; for (let i = 6; i >= 0; i--) days.push(addDays(today, -i));
  const dailyNotes = days.filter(d => S.checklistDocs && S.checklistDocs[d] && S.checklistDocs[d].note).map(d => ({ date: d, kind: "Daily note", name: S.checklistDocs[d].note }));
  const notesThisWeek = [...S.health.filter(h => h.status !== "due" && inWeek(h)), ...dailyNotes].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  const checklist = days.filter(d => S.checklistDocs && S.checklistDocs[d]).map(d => {
    const items = checklistFor(st, d), done = S.checklistDocs[d];
    const ticked = items.filter(i => done[i.key]).length;
    return { date: d, ticked, total: items.length, complete: items.length > 0 && ticked === items.length };
  });
  return {
    today, alive, arrived, sold, died, mortality: arrived ? died / arrived * 100 : 0,
    diedThisWeek: sum(flock.filter(e => e.kind === "death" && inWeek(e)), e => e.count),
    soldThisWeek: sum(flock.filter(e => e.kind === "sold" && inWeek(e)), e => e.count),
    pens: activePens(pens).map(p => ({ name: p.name, count: penCount(p, flock), weeks: ageWeeks(p, today) })),
    ageWeeks: ages.length ? Math.max(...ages) : null,
    saleDate: st.saleDate, daysToSale: st.saleDate ? daysBetween(today, st.saleDate) : null,
    money: { all, week, month, byCategory, salesRevenue, perBirdSold: sold ? salesRevenue / sold : null,
      costPerBirdRaised: arrived ? all.out / arrived : null,            // what each bird that arrived has cost so far
      toRecover: Math.max(0, -all.net), toRecoverPerBird: alive && all.net < 0 ? -all.net / alive : null },
    feed: { growers, maize, mix, rates, feedCostPerDay, feedCostPerBirdDay: alive ? feedCostPerDay / alive : null, lowDays: st.lowDays },
    hens, eggsOn: st.eggsOn, laying: st.eggsOn ? layingStats(S.eggs, hens, today) : null, firstLay: firstLayDate(activePens(pens)),
    due, notesThisWeek, checklist, daysRecorded: checklist.length, daysComplete: checklist.filter(d => d.complete).length
  };
}
