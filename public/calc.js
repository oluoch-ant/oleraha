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
/** Time of day a checklist line names, as minutes after midnight ("8am: …", "2:30pm …", "14:00 …"), or null. */
export function itemTime(text) {
  const m = String(text).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (!m) return null;
  let h = Number(m[1]); const min = Number(m[2] || 0), ap = (m[3] || "").toLowerCase();
  if (!ap && !m[2]) return null;               // a bare number like "2 bags" is not a time
  if (ap === "pm" && h < 12) h += 12; if (ap === "am" && h === 12) h = 0;
  return h > 23 || min > 59 ? null : h * 60 + min;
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
  let kg = 0, last = null, tracked = false;   // tracked: a purchase or check has been seen, so stock is known
  const shortfalls = [], checks = [];   // things that don't add up, for findIssues
  const drain = (from, to) => {   // daily use between two dates, only before the batches take over
    const end = mixFrom && mixFrom < to ? (mixFrom > from ? mixFrom : from) : to;
    return ratePerDay * Math.max(0, daysBetween(from, end));
  };
  for (const f of ev) {
    if (last) kg = Math.max(0, kg - drain(last, f.date));
    if (f.kind === "check") { if (tracked) checks.push({ id: f.id, date: f.date, expected: kg, counted: Number(f.kg) || 0 }); kg = Number(f.kg) || 0; tracked = true; }
    else if (f.kind === "buy") { kg += Number(f.kg) || 0; tracked = true; }
    else {
      const need = Number(item === "growers" ? f.growersKg : f.maizeKg) || 0;
      if (tracked && need > kg + 0.5) shortfalls.push({ id: f.id, date: f.date, needed: need, had: kg });
      kg = Math.max(0, kg - need);
    }
    last = f.date;
  }
  if (last) kg = Math.max(0, kg - drain(last, today));
  const days = ratePerDay ? kg / ratePerDay : 0;
  return { kg, days, rate: ratePerDay, any: ev.some(f => f.kind !== "mix"), last, byBatches: !!mixFrom, shortfalls, checks };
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
    due, notesThisWeek, checklist, daysRecorded: checklist.length, daysComplete: checklist.filter(d => d.complete).length,
    issues: findIssues(S, today, penName, S.dismissed || {}).length
  };
}

/* ---------- things to check ---------- */
/**
 * Looks for records that don't add up and returns questions for Lucy, each
 * with a stable id (so "It's right" can hide it for good) and, where one
 * action settles it, that action. `S` as for report(); `dismissed` is {id: true}.
 */
export function findIssues(S, today, penName, dismissed = {}) {
  const out = [];
  const add = (id, severity, text, action) => { if (!dismissed[id]) out.push({ id, severity, text, action }); };
  const st = withDefaults(S.settings), pens = S.pens, flock = S.flock, feed = S.feed;
  const rates = feedRates(st, feed);
  const fmt = d => d;   // dates are shown as given; the app formats them

  // Feed: batches bigger than stock, counts far from expected, maize used but never bought
  for (const item of ["growers", "maize"]) {
    const name = FEED_ITEMS[item].toLowerCase();
    const level = stockLevel(feed, item, rates[item], today);
    for (const sf of level.shortfalls) add(`short:${item}:${sf.id}`, "bad",
      `On ${fmt(sf.date)} the batch needed ${sf.needed} kg of ${name} but only ${sf.had.toFixed(0)} kg was in stock. Was a bag opened without being recorded? Add the purchase, or do a stock check.`);
    const c = level.checks[level.checks.length - 1];
    if (c && c.expected > 0) {
      const diff = c.counted - c.expected;
      if (Math.abs(diff) > Math.max(10, c.expected * 0.25)) add(`check:${item}:${c.id}`, "warn",
        `Your count on ${fmt(c.date)} (${c.counted} kg ${name}) was ${Math.abs(diff).toFixed(0)} kg ${diff < 0 ? "less" : "more"} than expected (${c.expected.toFixed(0)} kg). If feed is going ${diff < 0 ? "faster" : "slower"} than the setting, change "Days one bag's mix lasts" in Setup.`);
    }
  }
  if (mixes(feed).some(m => Number(m.maizeKg) > 0) && !feed.some(f => f.item === "maize" && (f.kind === "buy" || f.kind === "check")))
    add("maize:none", "warn", "Batches use crushed maize but no maize purchase or stock check is recorded, so the maize stock can't be tracked. Add the last maize purchase on the Feed tab.");

  // Birds: notes that contradict the entry, sales with no money, pens overdrawn, hens > birds
  for (const e of flock) {
    const note = String(e.note || "");
    if (e.kind === "death" && /\b(sold|sale|buyer)\b/i.test(note)) add(`note:${e.id}`, "bad",
      `Recorded as died on ${fmt(e.date)} (${e.count} in ${penName(e.penId)}), but the note says "${note}". Should it be a sale?`, { type: "delete", col: "flock", id: e.id, label: "Delete it, I'll re-enter it as a sale" });
    if (e.kind === "sold" && /\b(died|dead|death)\b/i.test(note)) add(`note:${e.id}`, "bad",
      `Recorded as sold on ${fmt(e.date)}, but the note says "${note}". Should it be a death?`, { type: "delete", col: "flock", id: e.id, label: "Delete it, I'll re-enter it as a death" });
    if (e.kind === "sold" && !(Number(e.amount) > 0)) add(`noamount:${e.id}`, "warn",
      `Sold ${e.count} birds from ${penName(e.penId)} on ${fmt(e.date)} with no amount, so the money isn't counted. Delete and re-enter it with the amount if it was paid for.`, { type: "delete", col: "flock", id: e.id, label: "Delete it" });
  }
  // walk the flock in date order and see if any pen goes below zero
  const counts = {}; for (const p of pens) counts[p.id] = Number(p.startCount) || 0;
  const ordered = flock.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  const over = new Set();
  for (const e of ordered) {
    const c = Number(e.count) || 0;
    if (e.kind === "bought") counts[e.penId] = (counts[e.penId] || 0) + c;
    else {
      const had = counts[e.penId] || 0;
      if (c > had && !over.has(e.penId)) { over.add(e.penId); add(`over:${e.id}`, "bad",
        `${penName(e.penId)} couldn't lose ${c} birds on ${fmt(e.date)}: it had ${had} by the records. Check the pen or the count on that entry.`); }
      counts[e.penId] = had - c;
      if (e.kind === "moved") counts[e.toPen] = (counts[e.toPen] || 0) + c;
    }
  }
  for (const p of activePens(pens)) {
    const n = penCount(p, flock);
    if (Number(p.hens) > n) add(`hens:${p.id}`, "warn", `${p.name} has ${p.hens} hens recorded but only ${n} birds. Edit the pen in Setup.`);
  }

  // Duplicates: the same thing twice on one day
  const dup = (rows, key, label, col) => {
    const seen = {};
    for (const r of rows.slice().sort((a, b) => String(a.created || "").localeCompare(String(b.created || "")))) {
      const k = key(r); if (!k) continue;
      if (seen[k]) add(`dup:${col}:${r.id}`, "warn", `Two identical entries on ${fmt(r.date)}: ${label(r)}. One may be a double tap.`, { type: "delete", col, id: r.id, label: "Delete the second one" });
      else seen[k] = r;
    }
  };
  dup(flock, e => `${e.date}|${e.penId}|${e.kind}|${e.count}|${e.toPen || ""}`, e => `${e.kind} ${e.count} in ${penName(e.penId)}`, "flock");
  dup(feed.filter(f => f.kind === "buy"), f => `${f.date}|${f.item}|${f.kg}|${f.cost}`, f => feedLabel(f), "feed");
  dup(S.money, m => `${m.date}|${m.category}|${m.amount}`, m => `${m.category} KSh ${m.amount}`, "money");

  // Care: done but dated ahead
  for (const h of S.health) if (h.status !== "due" && h.date > today) add(`future:${h.id}`, "warn",
    `"${h.name}" is marked done but dated ${fmt(h.date)}, which is ahead. Should it be due on that date?`, { type: "update", col: "health", id: h.id, data: { status: "due" }, label: "Make it due" });

  // Feed bought with no cost (history part bags excepted: they carry a cost)
  for (const f of feed) if (f.kind === "buy" && !(Number(f.cost) > 0) && f.item !== "greens") add(`nocost:${f.id}`, "warn",
    `${feedLabel(f)} on ${fmt(f.date)} has no cost, so it's missing from the money. If it was paid for, delete and re-enter it with the cost.`, { type: "delete", col: "feed", id: f.id, label: "Delete it" });

  return out.sort((a, b) => (a.severity === "bad" ? 0 : 1) - (b.severity === "bad" ? 0 : 1));
}
