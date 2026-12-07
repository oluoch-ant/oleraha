// Sends reminder notifications to the phones that turned them on in Setup.
// Runs every half hour from GitHub Actions (.github/workflows/reminders.yml)
// with a service account key in GOOGLE_APPLICATION_CREDENTIALS. Uses the same
// calculations as the app (public/calc.js), so it says what the app would say.
//
//   7am      what needs doing: feed to buy, care due or overdue, a batch to mix
//   +30 min  a timed checklist job ("8am: …") still unticked half an hour on
//   6pm      checklist jobs still open
//   Sun 8am  the week's headline numbers
// Each is sent once per day; what was sent is kept in farms/{farm}/flags/reminders.
//
// Flags:  --dry-run   work everything out and print it, send nothing
//         --at HH:MM  pretend it is this Nairobi time (testing)
//         --date YYYY-MM-DD  pretend it is this day (testing)
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import * as C from "../public/calc.js";

const FARM = "oleraha", TZ = "Africa/Nairobi";
const args = process.argv.slice(2);
const flag = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const DRY = args.includes("--dry-run");
const TEST = args.includes("--test");   // send "reminders are working" to every registered phone
const LATE_MIN = 30;             // remind this long after a timed job's time
const MORNING = 7 * 60, NOON = 12 * 60, EVENING = 18 * 60, SUNDAY = 8 * 60;   // morning and Sunday messages only go out before noon

const now = new Date();
const nairobi = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" }).formatToParts(now);
const part = t => nairobi.find(p => p.type === t).value;
const today = flag("--date") || `${part("year")}-${part("month")}-${part("day")}`;
const [hh, mm] = (flag("--at") || `${part("hour")}:${part("minute")}`).split(":").map(Number);
const minutes = (hh % 24) * 60 + mm;
const dow = C.parse(today).getDay();

const emulator = !!process.env.FIRESTORE_EMULATOR_HOST;
initializeApp(emulator ? { projectId: process.env.GCLOUD_PROJECT || "demo-oleraha" } : { credential: applicationDefault(), projectId: process.env.GCLOUD_PROJECT || "oleraha-poultry" });
const db = getFirestore();
const farm = db.collection("farms").doc(FARM);

const col = async name => (await farm.collection(name).get()).docs.map(d => ({ id: d.id, ...d.data() }));
const [farmDoc, pens, flock, feed, money, eggs, health, devices, flagsDoc] = await Promise.all([
  farm.get(), col("pens"), col("flock"), col("feed"), col("money"), col("eggs"), col("health"), col("devices"), farm.collection("flags").doc("reminders").get()
]);
if (!farmDoc.exists) { console.log("No farm document; nothing to do."); process.exit(0); }
const settings = C.withDefaults(farmDoc.data().settings);
const penName = id => id === "all" ? "All pens" : (pens.find(p => p.id === id) || {}).name || "pen";
const fmt = s => s ? C.parse(s).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
const todayDoc = await farm.collection("checklist").doc(today).get();
const ticked = todayDoc.exists ? todayDoc.data() : {};
const sent = (flagsDoc.exists ? flagsDoc.data() : {})[today] || {};

const messages = [];   // {key, title, body, to: "all" | email}

// Morning: what needs doing
if (TEST) messages.push({ key: "test-" + Date.now(), title: "Reminders are working", body: "This phone will get the farm's reminders: what needs doing at 7am, jobs still open, and the week's summary on Sunday.", to: "all" });
if (minutes >= MORNING && minutes < NOON && !sent.morning) {
  const lines = [];
  const rates = C.feedRates(settings, feed);
  for (const item of ["growers", "maize"]) {
    const level = C.stockLevel(feed, item, rates[item], today), st = C.feedStatus(level, settings.lowDays);
    const name = C.FEED_ITEMS[item].toLowerCase();
    if (st === "out") lines.push(`${C.FEED_ITEMS[item]} has run out. Buy ${name} today.`);
    else if (st === "low") lines.push(`${C.FEED_ITEMS[item]}: about ${Math.floor(level.days)} day${Math.floor(level.days) === 1 ? "" : "s"} left. Buy by ${fmt(C.addDays(today, Math.max(0, Math.floor(level.days) - 1)))}.`);
  }
  const mix = C.mixLevel(feed, rates.mix, today);
  if (mix.any && rates.measured && mix.days < 0.5) lines.push("The mix is nearly finished. Mix a new batch.");
  for (const h of health.filter(h => h.status === "due" && h.date && C.daysBetween(today, h.date) <= 1).sort((a, b) => a.date < b.date ? -1 : 1)) {
    const d = C.daysBetween(today, h.date);
    lines.push(`${h.kind}: ${h.name} (${penName(h.penId)}) ${d < 0 ? "was due " + fmt(h.date) : d === 0 ? "is due today" : "is due tomorrow"}.`);
  }
  if (lines.length) messages.push({ key: "morning", title: "Today at the farm", body: lines.join("\n"), to: "all" });
  else sent.morning = true;   // nothing to say today; don't keep checking
}

// Timed checklist jobs still unticked half an hour after their time
const items = C.checklistFor(settings, today);
for (const it of items) {
  const t = C.itemTime(it.text);
  if (t == null || ticked[it.key] || sent["late:" + it.key]) continue;
  if (minutes >= t + LATE_MIN) messages.push({ key: "late:" + it.key, title: "Still to do", body: it.text, to: "all" });
}

// Evening: anything still open
if (minutes >= EVENING && !sent.evening) {
  const open = items.filter(i => !ticked[i.key]);
  if (open.length) messages.push({ key: "evening", title: `${open.length} job${open.length === 1 ? "" : "s"} still open today`, body: open.map(i => i.text).join("\n"), to: "all" });
  else sent.evening = true;
}

// Sunday: the week's headline
if (dow === 0 && minutes >= SUNDAY && minutes < NOON && !sent.sunday) {
  const checklistDocs = {};
  for (let i = 0; i < 7; i++) { const d = C.addDays(today, -i); const doc = await farm.collection("checklist").doc(d).get(); if (doc.exists) checklistDocs[d] = doc.data(); }
  const r = C.report({ settings, pens, flock, feed, money, eggs, health, checklistDocs }, today, penName);
  const body = `${r.alive} birds alive, ${r.died} died in all (${r.mortality.toFixed(1)}%). This week: ${r.diedThisWeek} died, ${r.soldThisWeek} sold; in KSh ${Math.round(r.money.week.in).toLocaleString("en-KE")}, out KSh ${Math.round(r.money.week.out).toLocaleString("en-KE")}. Growers: ${r.feed.growers.kg.toFixed(0)} kg, ${r.feed.growers.days.toFixed(1)} days. Open the Money tab for the full summary.`;
  messages.push({ key: "sunday", title: "Week's summary", body, to: "all" });
}

console.log(`${today} ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")} Nairobi · ${devices.length} device${devices.length === 1 ? "" : "s"} · ${messages.length} message${messages.length === 1 ? "" : "s"}${DRY ? " (dry run)" : ""}`);
for (const m of messages) console.log(`- [${m.key}] ${m.title}: ${m.body.replace(/\n/g, " / ")}`);

if (!DRY && messages.length && devices.length) {
  const messaging = getMessaging();
  const dead = new Set();
  for (const m of messages) {
    const tokens = devices.filter(d => m.to === "all" || d.email === m.to).map(d => d.id);
    if (!tokens.length) continue;
    const res = await messaging.sendEachForMulticast({
      tokens,
      notification: { title: m.title, body: m.body },
      data: { tag: m.key.replace(/[^a-z0-9]/gi, "-"), url: "./" },
      webpush: { headers: { Urgency: "high", TTL: "21600" }, notification: { icon: "icons/icon-192.png" } }
    });
    res.responses.forEach((r, i) => { if (!r.success && /not-registered|invalid-registration|invalid-argument/.test(String(r.error && r.error.code))) dead.add(tokens[i]); });
    console.log(`  sent ${res.successCount}/${tokens.length}` + (res.failureCount ? `, ${res.failureCount} failed` : ""));
  }
  for (const t of dead) { await farm.collection("devices").doc(t).delete(); console.log("  removed a phone that no longer accepts reminders"); }
}
if (!DRY) {
  for (const m of messages) sent[m.key] = true;
  await farm.collection("flags").doc("reminders").set({ [today]: sent }, { merge: true });
}
