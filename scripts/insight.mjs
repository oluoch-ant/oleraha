// Writes a plain-English read of how the farm is doing, from the records, using Claude.
// Runs after the reminders job (same workflow). It writes when either:
//   - someone pressed "Ask for a fresh summary" in the app (flags/insight.requested newer than lastRun), or
//   - it is Sunday morning (Nairobi) and this week's summary hasn't been written.
// The result goes to farms/{farm}/insights/{timestamp} and a push says it's ready.
// The numbers panel in the app stays the source of truth; this is a reading of them.
//
// Flags: --force (write now), --dry-run (print the prompt and the answer, store nothing)
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import Anthropic from "@anthropic-ai/sdk";
import * as C from "../public/calc.js";

const FARM = "oleraha", TZ = "Africa/Nairobi", MODEL = "claude-opus-5-5";
const args = process.argv.slice(2), DRY = args.includes("--dry-run"), FORCE = args.includes("--force");

const parts = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit" }).formatToParts(new Date());
const part = t => parts.find(p => p.type === t).value;
const today = `${part("year")}-${part("month")}-${part("day")}`, hour = Number(part("hour")) % 24, dow = C.parse(today).getDay();

const emulator = !!process.env.FIRESTORE_EMULATOR_HOST;
initializeApp(emulator ? { projectId: process.env.GCLOUD_PROJECT || "demo-oleraha" } : { credential: applicationDefault(), projectId: process.env.GCLOUD_PROJECT || "oleraha-poultry" });
const db = getFirestore(), farm = db.collection("farms").doc(FARM);
const flagRef = farm.collection("flags").doc("insight");
const flag = (await flagRef.get()).data() || {};
const requested = flag.requested && (!flag.lastRun || flag.requested > flag.lastRun);
const sundayDue = dow === 0 && hour >= 8 && hour < 12 && (flag.lastWeekly || "") < today;
if (!FORCE && !requested && !sundayDue) { console.log("Nothing to write: no request, not Sunday morning."); process.exit(0); }
if (!process.env.ANTHROPIC_API_KEY && !DRY) { console.log("No ANTHROPIC_API_KEY; cannot write the summary."); process.exit(0); }

const col = async name => (await farm.collection(name).get()).docs.map(d => ({ id: d.id, ...d.data() }));
const [farmDoc, pens, flock, feed, money, eggs, health, devices] = await Promise.all([farm.get(), col("pens"), col("flock"), col("feed"), col("money"), col("eggs"), col("health"), col("devices")]);
const settings = C.withDefaults(farmDoc.data()?.settings);
const penName = id => id === "all" ? "All pens" : (pens.find(p => p.id === id) || {}).name || "pen";
const checklistDocs = {};
for (let i = 0; i < 14; i++) { const d = C.addDays(today, -i); const doc = await farm.collection("checklist").doc(d).get(); if (doc.exists) checklistDocs[d] = doc.data(); }
const S = { settings, pens, flock, feed, money, eggs, health, checklistDocs };
const now = C.report(S, today, penName);
const weekFrom = C.weekStart(today), lastWeekEnd = C.addDays(weekFrom, -1), lastWeekFrom = C.weekStart(lastWeekEnd);
const lastWeek = C.report(S, lastWeekEnd, penName);   // the full Monday-to-Sunday week before this one
const since = d => x => x.date && x.date >= d;
const fortnight = C.addDays(today, -14);
const round = n => n == null ? null : Math.round(n);

// Compact, factual context. Only what the app already computes or stores.
const context = {
  date: today, farm: farmDoc.data()?.name, breed: farmDoc.data()?.breed, readers: "Anthony (owner) and Lucia (runs the farm day to day)",
  flock: { alive: now.alive, arrived: now.arrived, sold: now.sold, died: now.died, mortalityPct: +now.mortality.toFixed(1), ageWeeks: now.ageWeeks, pens: now.pens, saleDate: now.saleDate || null, daysToSale: now.daysToSale, hens: now.hens, eggsOn: now.eggsOn, hensReach20WeeksOn: now.firstLay },
  thisWeek: { from: weekFrom, to: today, note: "Monday to today; on a Monday this is one day", died: now.diedThisWeek, sold: now.soldThisWeek, cashIn: round(now.money.week.in), cashOut: round(now.money.week.out), checklistDaysComplete: now.daysComplete, checklistDaysRecorded: now.daysRecorded },
  lastWeek: { from: lastWeekFrom, to: lastWeekEnd, died: lastWeek.diedThisWeek, sold: lastWeek.soldThisWeek, cashIn: round(lastWeek.money.week.in), cashOut: round(lastWeek.money.week.out) },
  month: { cashIn: round(now.money.month.in), cashOut: round(now.money.month.out) },
  allTime: { cashIn: round(now.money.all.in), cashOut: round(now.money.all.out), cashInMinusOut: round(now.money.all.net), toRecoverPerBirdAlive: round(now.money.toRecoverPerBird), costPerBirdRaised: round(now.money.costPerBirdRaised), averagePerBirdSold: round(now.money.perBirdSold), spendingByCategory: Object.fromEntries(Object.entries(now.money.byCategory).map(([k, v]) => [k, round(v)])) },
  feed: { growersKg: round(now.feed.growers.kg), growersDays: +now.feed.growers.days.toFixed(1), maizeKg: now.feed.maize.any ? round(now.feed.maize.kg) : null, maizeDays: now.feed.maize.any ? +now.feed.maize.days.toFixed(1) : null, mixKgPerDay: +now.feed.rates.mix.toFixed(1), rateMeasuredFromBatches: now.feed.rates.measured, growersCostPerDayKSh: round(now.feed.feedCostPerDay), growersCostPerBirdPerDayKSh: +(now.feed.feedCostPerBirdDay || 0).toFixed(2), bagPriceKSh: settings.bagPrice, bagLastsDays: settings.mixDays },
  feedLast14Days: feed.filter(since(fortnight)).sort((a, b) => a.date < b.date ? -1 : 1).map(f => f.kind === "mix" ? `${f.date} mixed ${f.growersKg} kg growers + ${f.maizeKg} kg maize${f.note ? " (" + f.note + ")" : ""}` : f.kind === "check" ? `${f.date} stock check ${f.kg} kg ${f.item}${f.note ? " (" + f.note + ")" : ""}` : `${f.date} bought ${f.bags || ""} ${f.item} ${f.kg || ""} kg for KSh ${f.cost || 0}${f.note ? " (" + f.note + ")" : ""}`),
  flockLast14Days: flock.filter(since(fortnight)).sort((a, b) => a.date < b.date ? -1 : 1).map(e => `${e.date} ${e.kind} ${e.count} in ${penName(e.penId)}${e.toPen ? " to " + penName(e.toPen) : ""}${e.amount ? " KSh " + e.amount : ""}${e.note ? " (" + e.note + ")" : ""}`),
  careDue: now.due.map(h => `${h.date} ${h.kind}: ${h.name} (${penName(h.penId)})`),
  notesLast14Days: [...health.filter(h => h.status !== "due" && since(fortnight)(h)).map(h => `${h.date} ${h.kind}: ${h.name}`), ...Object.entries(checklistDocs).filter(([, d]) => d.note).map(([d, v]) => `${d} daily note: ${v.note}`)].sort(),
  thingsToCheck: C.findIssues(S, today, penName, (await farm.collection("flags").doc("dismissed").get()).data() || {}).map(i => i.text),
  farmNotes: settings.notes || ""
};

const system = `You review the records of Oleraha, a small Improved Kienyeji poultry farm in Kenya, and tell the owner and the person running it how the farm is doing. You write for Anthony (owner) and Lucia (runs the farm). British English. Money in KSh with thousands separators. Plain, direct, warm, no padding, no praise for its own sake.

Use only the figures and notes given. Do not invent numbers, causes, prices or advice that the records cannot support; if something important can't be told from the records, say what is missing in one line. Where you compare, name both figures. Treat "cash in minus cash out" as cash, not profit: the live birds are not valued.

Write 150 to 230 words, in this shape, with these exact headings on their own lines:
How it's going
What changed this week
Watch
Suggestions

"Suggestions" has at most three short items, each something Lucia or Anthony can act on this week, drawn from the records. Use short paragraphs; no bullet symbols except in Suggestions, where each item starts with "- ". No preamble, no sign-off.`;

const user = `Records as at ${today}:\n${JSON.stringify(context, null, 1)}`;
if (DRY) console.log(user.slice(0, 3000));

let text = "", usage = null;
if (!DRY || process.env.ANTHROPIC_API_KEY) {
  const client = new Anthropic();
  const res = await client.beta.messages.create({
    model: MODEL, max_tokens: 2000,
    betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    output_config: { effort: "medium" },
    system, messages: [{ role: "user", content: user }]
  });
  if (res.stop_reason === "refusal") { console.log("The model declined to write the summary:", res.stop_details && res.stop_details.explanation); process.exit(0); }
  text = res.content.filter(b => b.type === "text").map(b => b.text).join("\n").trim();
  usage = { in: res.usage.input_tokens, out: res.usage.output_tokens, model: res.model };
  console.log(`\n${text}\n\n(${usage.model}: ${usage.in} in, ${usage.out} out)`);
}
if (DRY || !text) process.exit(0);

const stamp = new Date().toISOString();
await farm.collection("insights").doc(stamp.slice(0, 19).replace(/[:T]/g, "-")).set({ date: today, created: stamp, text, model: usage.model, why: requested ? "requested" : sundayDue ? "sunday" : "forced", requestedBy: requested ? flag.requestedBy || "" : "" });
await flagRef.set({ lastRun: stamp, ...(sundayDue ? { lastWeekly: today } : {}) }, { merge: true });

if (devices.length) {
  const tokens = devices.map(d => d.id);
  const res = await getMessaging().sendEachForMulticast({ tokens, notification: { title: "Your farm summary is ready", body: text.split("\n").find(l => l && !/^How it's going$/i.test(l)) || "Open Money to read it." }, data: { tag: "insight", url: "./#money" }, webpush: { headers: { Urgency: "normal", TTL: "43200" }, notification: { icon: "icons/icon-192.png" } } });
  console.log(`notified ${res.successCount}/${tokens.length}`);
}
