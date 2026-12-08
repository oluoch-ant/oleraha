// Oleraha Poultry farm book. Plain JavaScript, Firestore for records, Google sign-in.
import * as fb from "./vendor/firebase.js";
import * as C from "./calc.js";
import { T } from "./strings.js";
import { applySeed, applyHistory, HISTORY_VERSION } from "./seed.js";
import { makeXlsx } from "./xlsx.js";
import { THEMES, applyTheme, savedTheme } from "./themes.js";
import { firebaseConfig, FARM_ID, USE_EMULATORS, EMULATOR_PROJECT, USER_NAMES, VAPID_KEY } from "./firebase-config.js";

const APP_VERSION = "2026-12-08.6";
let theme = applyTheme(savedTheme());
window.__booted = true;
const CONFIGURED = USE_EMULATORS || !!firebaseConfig.apiKey;

/* ---------- helpers ---------- */
const KES = n => "KSh " + Math.round(n || 0).toLocaleString("en-KE");
const KES2 = n => "KSh " + (Number(n) || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = s => s ? C.parse(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
const fmtShort = s => s ? C.parse(s).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
const n1 = x => (Math.round(x * 10) / 10).toFixed(1);
let TODAY = C.iso(new Date());

/* ---------- state ---------- */
const COLS = ["pens", "flock", "feed", "money", "eggs", "health"];
const S = { user: null, farm: undefined, pens: [], flock: [], feed: [], money: [], eggs: [], health: [], checklist: {}, checklistDocs: {}, dismissed: {}, insights: [], insightFlag: {}, ready: false, denied: false, pending: {}, fromCache: false };
const settings = () => C.withDefaults(S.farm && S.farm.settings);
const penName = id => id === "all" ? T.allPens : (S.pens.find(p => p.id === id) || {}).name || "pen";
const biggestPen = () => pensInUse().slice().sort((a, b) => C.penCount(b, S.flock) - C.penCount(a, S.flock))[0];
const pensInUse = () => C.activePens(S.pens);
const isSunday = () => C.parse(TODAY).getDay() === 0;
let editingPen = null;
let editing = null;   // {col, id} of a history entry being edited
let pushToken = null;   // this device's reminder token, once known
let swReg = null;
const editRec = col => editing && editing.col === col ? (S[col] || []).find(r => r.id === editing.id) : null;
const sel = (v, cur) => v === cur ? "selected" : "";
const optList = (opts, cur) => opts.map(([v, l]) => `<option value="${esc(v)}" ${sel(v, cur)}>${esc(l)}</option>`).join("");

/* ---------- firebase ---------- */
let app, auth, db, farmRef;
const unsubs = [];
if (CONFIGURED) {
  const cfg = USE_EMULATORS
    ? { ...firebaseConfig, apiKey: firebaseConfig.apiKey || "demo-key", projectId: EMULATOR_PROJECT, authDomain: location.host }
    : firebaseConfig;
  app = fb.initializeApp(cfg);
  auth = fb.getAuth(app);
  db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
  if (USE_EMULATORS) {
    fb.connectAuthEmulator(auth, "http://" + location.hostname + ":9099", { disableWarnings: true });
    fb.connectFirestoreEmulator(db, location.hostname, 8080);
  }
  farmRef = fb.doc(db, "farms", FARM_ID);
}

/* ---------- tabs ---------- */
const ICON = {
  home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  birds: '<path d="M7 18c-2-1-3-3-3-5 0-4 3-7 7-7 2 0 3 1 4 2l3-1-1 3c1 1 1 2 1 3 0 3-3 5-6 5H9l-2 2z"/><circle cx="15" cy="9" r=".8"/>',
  feed: '<path d="M6 3h12l-1 4H7zM7 7l-1 13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1L17 7"/><path d="M10 12h4"/>',
  money: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  care: '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/><path d="M12 9v5M9.5 11.5h5"/>',
  setup: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>'
};
const TAB_KEYS = ["home", "birds", "feed", "money", "care", "setup"];
let tab = TAB_KEYS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
const tabsEl = document.getElementById("tabs");
function drawTabs() {
  const sym = { home: "i-home", birds: "i-bird", feed: "i-feed", money: "i-money", care: "i-care", setup: "i-setup" };
  tabsEl.innerHTML = TAB_KEYS.map(k => `<button data-tab="${k}" class="${k === "setup" ? "setup-tab" : ""}" ${k === tab ? 'aria-current="page"' : ""}><svg aria-hidden="true"><use href="#${sym[k]}"/></svg>${T.tabs[k]}</button>`).join("");
}
function goTab(k) { tab = k; history.replaceState(null, "", "#" + k); editingPen = null; editing = null; if (k === "home") countedHome = false; drawTabs(); render(); window.scrollTo(0, 0); }
tabsEl.addEventListener("click", e => { const b = e.target.closest("button"); if (b) goTab(b.dataset.tab); });
addEventListener("hashchange", () => { const h = location.hash.slice(1); if (TAB_KEYS.includes(h) && h !== tab) goTab(h); });
drawTabs();

/* ---------- sync status ---------- */
let flashT;
function syncStatus() {
  if (!S.user || !S.ready) return null;
  const pending = Object.values(S.pending).some(Boolean);
  if (!navigator.onLine) return [pending ? T.offlinePending : T.offline, ""];
  if (pending) return [T.syncing, ""];
  return [T.saved, ""];
}
function setSync(text) { const el = document.getElementById("sync"); if (el) el.textContent = text; }
function showSync() { const s = syncStatus(); if (s) setSync(s[0]); }
function flash(msg, bad) {
  let t = document.getElementById("flash");
  if (!t) { t = document.createElement("div"); t.id = "flash"; document.body.appendChild(t); }
  t.className = "toast" + (bad ? " bad" : ""); t.textContent = msg; t.hidden = false;
  clearTimeout(flashT); flashT = setTimeout(() => { t.hidden = true; }, bad ? 4000 : 1800);
}
function showErr(e) { console.error(e); flash(e && e.code === "resource-exhausted" ? T.errQuota : T.errSave, true); }
addEventListener("online", showSync); addEventListener("offline", showSync);

/* ---------- motion and haptics ---------- */
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const buzz = (ms = 12) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not supported */ } };
let countedHome = false;
function countUp() {
  if (reduced || countedHome) return;
  document.querySelectorAll(".count[data-n]").forEach(el => {
    const n = Number(el.dataset.n) || 0, t0 = performance.now(), dur = 650;
    const step = now => { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(n * e); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
  countedHome = true;
}

/* ---------- writes (fire and show; Firestore queues them offline) ---------- */
const col = name => fb.collection(farmRef, name);
function add(name, data) { fb.addDoc(col(name), { ...data, created: new Date().toISOString() }).catch(showErr); flash(navigator.onLine ? T.flashSaved : T.savedHere); buzz(); }
function update(name, id, data) { fb.updateDoc(fb.doc(farmRef, name, id), data).catch(showErr); flash(T.flashSaved); }
function del(name, id) { fb.deleteDoc(fb.doc(farmRef, name, id)).catch(showErr); flash(T.flashDeleted); }

/* ---------- auth ---------- */
async function signIn() {
  const provider = new fb.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try { await fb.signInWithPopup(auth, provider); }
  catch (e) {
    if (e && ["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/cancelled-popup-request"].includes(e.code)) {
      try { await fb.signInWithRedirect(auth, provider); } catch (e2) { flash(T.signInFailed, true); }
    } else if (!(e && e.code === "auth/popup-closed-by-user")) { console.error(e); flash(T.signInFailed, true); }
  }
}
function subscribe() {
  unsubscribe();
  S.ready = false; S.denied = false; S.pending = {}; S.farm = undefined;
  const waiting = new Set(["farm", ...COLS, "checklist", "dismissed"]);
  const timer = setTimeout(() => { if (!S.ready) setSync(T.cantReach); }, 12000);
  const done = (k, snap) => {
    S.pending[k] = snap.metadata.hasPendingWrites;
    waiting.delete(k);
    if (!waiting.size && !S.ready) { S.ready = true; clearTimeout(timer); }
    showSync(); render();
  };
  const onErr = err => {
    clearTimeout(timer);
    if (err && err.code === "permission-denied") { S.denied = true; S.ready = true; render(); return; }
    console.error(err); setSync(T.stopped); flash(T.stopped, true);
  };
  const opts = { includeMetadataChanges: true };
  unsubs.push(fb.onSnapshot(farmRef, opts, s => { S.farm = s.exists() ? s.data() : null; S.fromCache = s.metadata.fromCache; done("farm", s); }, onErr));
  for (const c of COLS) unsubs.push(fb.onSnapshot(col(c), opts, q => {
    S[c] = q.docs.map(d => ({ id: d.id, ...d.data() }));
    if (c === "pens") S.pens.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.name).localeCompare(String(b.name)));
    done(c, q);
  }, onErr));
  unsubs.push(fb.onSnapshot(fb.doc(farmRef, "flags", "dismissed"), opts, s => { S.dismissed = s.exists() ? s.data() : {}; done("dismissed", s); }, onErr));
  unsubs.push(fb.onSnapshot(fb.doc(farmRef, "flags", "insight"), opts, s => { S.insightFlag = s.exists() ? s.data() : {}; render(); }, () => {}));
  unsubs.push(fb.onSnapshot(fb.query(col("insights"), fb.orderBy("created", "desc"), fb.limit(6)), opts, q => { S.insights = q.docs.map(d => ({ id: d.id, ...d.data() })); render(); }, () => {}));
  unsubs.push(fb.onSnapshot(fb.query(col("checklist"), fb.where(fb.documentId(), ">=", C.addDays(TODAY, -60))), opts, q => {
    S.checklistDocs = {}; for (const d of q.docs) S.checklistDocs[d.id] = d.data();
    S.checklist[TODAY] = S.checklistDocs[TODAY] || {}; done("checklist", q);
  }, onErr));
}
function unsubscribe() { while (unsubs.length) unsubs.pop()(); }

/* ---------- render ---------- */
const main = document.getElementById("main");
const hdrEl = document.getElementById("hdr");
const firstName = () => { const u = S.user; if (!u) return ""; const known = USER_NAMES[String(u.email || "").toLowerCase()]; if (known) return known; const n = (u.displayName || "").trim().split(/\s+/)[0]; return n ? n[0].toUpperCase() + n.slice(1) : ""; };
const GEAR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">${ICON.setup}</svg>`;
let skipRestore = false;   // set when a form is deliberately replaced (edit started, saved or cancelled)
function render() {
  const saved = skipRestore ? { values: {}, open: [] } : captureForms(); skipRestore = false;
  const inApp = !!(S.user && S.ready && S.farm && !S.denied);
  tabsEl.hidden = !inApp;
  renderHeader(inApp);
  if (!CONFIGURED) main.innerHTML = configScreen();
  else if (!S.user) main.innerHTML = signInScreen();
  else if (S.denied) main.innerHTML = noAccessScreen();
  else if (!S.ready) main.innerHTML = `<div class="panel"><p class="empty">${T.loading}</p></div>`;
  else if (S.farm === null) main.innerHTML = S.fromCache ? `<div class="panel"><p class="empty">${T.cantReach}</p></div>` : seedScreen();
  else main.innerHTML = { home, birds, feed, money, care, setup }[tab]();
  if (tab === "setup") { const on = main.querySelector(".swatch.on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest" }); }
  restoreForms(saved);
  if (inApp && tab === "home") countUp();
}
function renderHeader(inApp) {
  const dateLine = C.parse(TODAY).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const sync = `<span id="sync" class="sync"></span>`;
  const brand = `<div class="brand"><img src="icons/icon-192.png" alt="">${T.appName.split(" ")[0]}</div>`;
  hdrEl.className = "hdr";
  if (!inApp) { hdrEl.innerHTML = `<div class="top">${brand}</div><div class="sub">${T.appSub} · ${dateLine}</div>`; return; }
  const who = `<button class="${tab === "setup" ? "gear" : "avatar"}" data-go="setup" aria-label="${T.tabs.setup}">${tab === "setup" ? GEAR : esc((firstName() || String(S.user.email || "?"))[0].toUpperCase())}</button>`;
  if (tab === "home") {
    const { st, growers, maize, gs, ms, mix, rates } = feedState();
    const birds = C.totalBirds(S.pens, S.flock);
    const next = S.health.filter(h => h.status === "due" && h.date).sort((a, b) => a.date < b.date ? -1 : 1)[0];
    const feedLine = (level, status) => !level.any ? T.notRecorded : `${level.kg.toFixed(0)} kg · ${status === "out" ? T.runOutShort : status === "low" ? T.buyByFn(fmtShort(C.addDays(TODAY, Math.max(0, Math.floor(level.days) - 1)))) : T.daysFn(n1(level.days))}`;
    hdrEl.innerHTML = `<div class="top">${brand}${who}</div>
      <div class="greet">${esc(T.greetingFn(new Date().getHours(), firstName()))}</div>
      <div class="sub">${dateLine} · ${sync}</div>
      <div class="ledger">
        <div class="row"><div><div class="big count" data-n="${birds}">${birds}</div><div class="l">${T.birdsOnFarm}</div></div>
          <div style="text-align:right"><div class="big" style="font-size:1.9rem">${growers.any ? n1(growers.days) : "—"}</div><div class="l">${T.daysOfGrowers}</div></div></div>
        <div class="gold"></div>
        <div class="line"><span>${T.growersMash}</span><span>${feedLine(growers, gs)}</span></div>
        <div class="line"><span>${T.crushedMaize}</span><span>${feedLine(maize, ms)}</span></div>
        ${mix.any && rates.measured ? `<div class="line"><span>${T.mixOnHand}</span><span>${mix.kg.toFixed(0)} kg · ${T.daysFn(n1(mix.days))}</span></div>` : ""}
        ${next ? `<div class="line"><span>${T.nextShort}: ${esc(next.name)}</span><span>${esc(penName(next.penId)).replace(/:.*$/, "")} · ${T.inDaysFn(C.daysBetween(TODAY, next.date))}</span></div>` : ""}
      </div>`;
  } else {
    const subs = { birds: T.birdsFn(C.totalBirds(S.pens, S.flock)), feed: feedState().rates.measured ? T.mixByBatchesPill : "", money: C.parse(TODAY).toLocaleDateString("en-GB", { month: "long" }) + " · " + T.report.weekOf(fmtShort(TODAY)), care: issues().length ? T.issuesCountFn(issues().length) : "", setup: "" };
    hdrEl.innerHTML = `<div class="top">${brand}${who}</div><div class="title">${T.tabs[tab]}</div><div class="sub">${[subs[tab], ""].filter(Boolean).join(" · ")}${subs[tab] ? " · " : ""}${sync}</div>`;
  }
  showSync();
}
// Keep what Lucy is typing when a snapshot re-renders the screen.
function captureForms() {
  const out = { values: {}, focus: document.activeElement && document.activeElement.id, sel: null, open: [...main.querySelectorAll("details[open]")].map(d => d.id).filter(Boolean) };
  if (document.activeElement && "selectionStart" in document.activeElement) { try { out.sel = [document.activeElement.selectionStart, document.activeElement.selectionEnd]; } catch (e) { /* not a text field */ } }
  main.querySelectorAll("form input, form select, form textarea").forEach(el => {
    if (!el.id) return;
    if (el.type === "checkbox") { if (el.checked !== el.defaultChecked) out.values[el.id] = { checked: el.checked }; }
    else if (el.tagName === "SELECT") { const d = [...el.options].findIndex(o => o.defaultSelected); if (el.selectedIndex !== (d < 0 ? 0 : d)) out.values[el.id] = { value: el.value }; }
    else if (el.value !== el.defaultValue) out.values[el.id] = { value: el.value };
  });
  return out;
}
function restoreForms(saved) {
  for (const id of saved.open || []) { const d = document.getElementById(id); if (d) d.open = true; }
  for (const [id, v] of Object.entries(saved.values)) { const el = document.getElementById(id); if (!el) continue; if ("checked" in v) el.checked = v.checked; else el.value = v.value; }
  if (saved.focus) { const el = document.getElementById(saved.focus); if (el && el.closest("form")) { el.focus({ preventScroll: true }); if (saved.sel && "setSelectionRange" in el) { try { el.setSelectionRange(saved.sel[0], saved.sel[1]); } catch (e) { /* number inputs */ } } } }
}

const LOGO = `<img class="logo" src="icons/icon-192.png" width="84" height="84" alt="">`;
const GOOGLE = `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.3 0 11.7-2.1 15.6-5.7l-7.6-5.9c-2.1 1.4-4.8 2.3-8 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>`;

function configScreen() {
  return `<section class="panel center">${LOGO}<h2>Firebase isn't set up yet</h2><p class="muted">Paste the <code>firebaseConfig</code> block from the Firebase console into <code>public/firebase-config.js</code>, then deploy again.</p></section>`;
}
function signInScreen() {
  return `<section class="panel center">${LOGO}<h2>${T.signInTitle}</h2><p class="muted">${T.signInBody}</p>
    <button class="btn google" id="signin">${GOOGLE}${T.signInBtn}</button></section>`;
}
function noAccessScreen() {
  return `<section class="panel center">${LOGO}<h2>${T.noAccessTitle}</h2><p class="muted">${esc(T.noAccessBodyFn(S.user.email))}</p>
    <button class="btn ghost" id="signout">${T.signOut}</button></section>`;
}
function seedScreen() {
  return `<section class="panel center">${LOGO}<h2>${T.setupTitle}</h2><p class="muted">${T.setupBody}</p>
    <button class="btn" id="seed">${T.setupBtn}</button><p class="muted">${esc(T.signedInAsFn(S.user.email))}</p></section>`;
}

function feedState() {
  const st = settings(), rates = C.feedRates(st, S.feed);
  const growers = C.stockLevel(S.feed, "growers", rates.growers, TODAY);
  const maize = C.stockLevel(S.feed, "maize", rates.maize, TODAY);
  const mix = C.mixLevel(S.feed, rates.mix, TODAY);
  return { st, rates, growers, maize, mix, gs: C.feedStatus(growers, st.lowDays), ms: C.feedStatus(maize, st.lowDays) };
}
const bar = (level, days, cls) => `<div class="feedbar ${cls}"><i style="width:${Math.min(100, level.days / Math.max(days, 1) * 100)}%"></i></div>`;
const buyBy = level => fmt(C.addDays(TODAY, Math.max(0, Math.floor(level.days) - 1)));
const THUMB = { death: ["r", "i-leaf"], sold: ["", "i-coin"], bought: ["", "i-bird"], moved: ["b", "i-move"], Vaccination: ["b", "i-syringe"], Deworming: ["a", "i-pill"], Treatment: ["a", "i-pill"], Note: ["", "i-note"], "Daily note": ["", "i-note"], buy: ["a", "i-bag"], check: ["b", "i-scale"], mix: ["a", "i-bowl"], in: ["", "i-coin"], out: ["", "i-money"], egg: ["a", "i-egg"] };
const thumb = k => { const [cls, ic] = THUMB[k] || ["", "i-note"]; return `<span class="thumb ${cls}"><svg aria-hidden="true"><use href="#${ic}"/></svg></span>`; };

function home() {
  const { st, growers, maize, mix, rates, gs, ms } = feedState();
  const rows = C.moneyRows(S.money, S.feed, S.flock, penName);
  const m = C.totals(rows, r => C.monthKey(r.date) === C.monthKey(TODAY));
  const w = C.totals(rows, r => r.date >= C.weekStart(TODAY) && r.date <= TODAY);
  const alerts = [];
  if (gs === "none") alerts.push(["warn", T.noFeedYet]);
  else if (gs === "out") alerts.push(["bad", T.growersOut]);
  else if (gs === "low") alerts.push(["bad", T.growersLowFn(Math.floor(growers.days), buyBy(growers))]);
  if (ms === "out") alerts.push(["bad", T.maizeOut]);
  if (mix.any && rates.measured && mix.days < 0.5) alerts.push(["warn", T.mixDue]);
  else if (ms === "low") alerts.push(["warn", T.maizeLowFn(Math.floor(maize.days), buyBy(maize))]);
  const due = S.health.filter(h => h.status === "due" && h.date && C.daysBetween(TODAY, h.date) <= 7).sort((a, b) => a.date < b.date ? -1 : 1);
  for (const h of due) { const od = C.daysBetween(TODAY, h.date) < 0; alerts.push([od ? "bad" : "warn", T.healthDueFn(h.name, penName(h.penId), od, fmt(h.date))]); }
  if (!alerts.length) alerts.push(["ok", T.nothingUrgent]);
  const sale = st.saleDate ? C.daysBetween(TODAY, st.saleDate) : null;
  return `
  <div class="alerts">${alerts.map(([k, t]) => `<div class="alert ${k}">${esc(t)}</div>`).join("")}</div>
  ${issuesPanel()}
  ${checklistPanel()}
  <section class="panel"><h3>${T.pens}</h3><div class="grid">
    ${pensInUse().map(p => { const w = C.ageWeeks(p, TODAY); return `<div class="stat card"><span class="v">${C.penCount(p, S.flock)}</span><span class="l">${esc(p.name)}${w != null ? " · " + T.wksFn(w) : ""}</span></div>`; }).join("")}
    <div class="stat card"><span class="v num" style="font-size:1.2rem">${sale == null ? T.notSet : sale < 0 ? T.passed : T.daysFn(sale)}</span><span class="l">${T.toSale}${st.saleDate ? " · " + fmt(st.saleDate) : ""}</span></div>
  </div></section>
  <section class="panel">
    <div class="row"><h3>${T.monthMoneyFn(C.parse(TODAY).toLocaleDateString("en-GB", { month: "long" }))}</h3><button class="btn small ghost" data-go="money">${T.openMoney}</button></div>
    <div class="grid">
      <div class="stat"><span class="v kes" style="color:var(--g)">${KES(m.in)}</span><span class="l">${T.moneyIn}</span></div>
      <div class="stat"><span class="v kes" style="color:var(--red)">${KES(m.out)}</span><span class="l">${T.moneyOut}</span></div>
      <div class="stat"><span class="v kes">${KES(m.net)}</span><span class="l">${T.balance}</span></div>
      <div class="stat"><span class="v kes">${KES(w.net)}</span><span class="l">${T.weekBalance}</span></div>
    </div>
  </section>
  ${isSunday() ? insightPanel() + reportPanel(true) : ""}`;
}

const issues = () => C.findIssues({ ...S, settings: settings() }, TODAY, penName, S.dismissed).map(i => ({ ...i, text: i.text.replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (_, d) => fmt(d)) }));
function issuesPanel() {
  const list = issues();
  if (!list.length) return "";
  return `<section class="panel"><div class="row"><h3>${T.issuesTitle}</h3><span class="pill r">${list.length}</span></div>
    <p class="muted" style="margin:0;font-size:.85rem">${T.issuesBody}</p>
    ${list.map(i => `<div class="issue"><div class="alert ${i.severity}">${esc(i.text)}</div>
      <div class="row">${i.action ? `<button class="btn small" data-fix="${esc(i.action.type)}" data-col="${esc(i.action.col)}" data-id="${esc(i.action.id)}" data-json='${esc(JSON.stringify(i.action.data || {}))}'>${esc(i.action.label)}</button>` : ""}<button class="btn small ghost" data-dismiss="${esc(i.id)}">${T.itsRight}</button></div></div>`).join("")}
  </section>`;
}

function checklistPanel() {
  const items = C.checklistFor(settings(), TODAY);
  const done = S.checklist[TODAY] || {};
  const n = items.filter(i => done[i.key]).length;
  const timeOf = text => { const t = C.itemTime(text); if (t == null) return ["", text]; const h = Math.floor(t / 60), m = t % 60; const lbl = `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`; return [lbl, text.replace(/^\d{1,2}(:\d{2})?\s*(am|pm)?\s*:?\s*/i, "")]; };
  return `<section class="panel"><div class="row"><h3>${T.checklist} · ${T.checklistDoneFn(n, items.length)}</h3></div>
    <div class="list">${items.map(i => { const [time, text] = timeOf(i.text); return `<label class="chk ${done[i.key] ? "done" : ""}"><input type="checkbox" id="chk-${i.key}" data-chk="${i.key}" ${done[i.key] ? "checked" : ""}><span class="box"><svg aria-hidden="true"><use href="#i-check"/></svg></span><span class="txt">${esc(text.charAt(0).toUpperCase() + text.slice(1))}${i.label ? ` <span class="pill m">${esc(i.label)}</span>` : ""}</span>${time ? `<span class="time">${time}</span>` : ""}</label>`; }).join("")}</div>
    <form data-form="daynote">
      <label class="full">${T.dayNote}<textarea id="dn-text" name="note" rows="3" placeholder="${T.dayNotePlaceholder}">${esc(done.note || "")}</textarea></label>
      <div class="full row"><button class="btn ghost small">${T.saveNote}</button></div>
    </form>
  </section>`;
}

const penOptions = (pen, extra = "", curId) => extra + pensInUse().map(p => `<option value="${esc(p.id)}" ${(curId ? p.id === curId : pen && p.id === pen.id) ? "selected" : ""}>${esc(p.name)}</option>`).join("");
const editBar = (rec, title) => rec ? `<div class="full row"><span class="pill m">${esc(T.editingFn(title))}</span><button type="button" class="btn small ghost" data-cancel-edit>${T.cancel}</button></div>` : "";
const saveBtn = (rec, label, cls = "") => `<button class="btn full ${cls}">${rec ? T.saveChanges : label}</button>`;
const dateInput = (id, name, { future = false, value } = {}) => `<input type="date" id="${id}" name="${name}" value="${esc(value || TODAY)}" min="${esc(settings().startDate)}" ${future ? "" : `max="${TODAY}"`} required>`;
const formCard = (id, title, inner, open = false) => `<details class="panel" id="${id}" ${open ? "open" : ""}><summary class="btn ${open ? "" : "ghost"}">${title}</summary>${inner}</details>`;

function birds() {
  const st = settings(), hens = C.hensTotal(pensInUse()), rec = editRec("flock");
  const lay = C.layingStats(S.eggs, hens, TODAY);
  const firstLay = C.firstLayDate(pensInUse());
  return `
  <section class="grid">${pensInUse().map(p => { const w = C.ageWeeks(p, TODAY); return `<div class="stat card"><span class="v">${C.penCount(p, S.flock)}</span><span class="l"><b>${esc(p.name)}</b>${w != null ? " · " + T.weeksOldFn(w) : ""}${p.note ? `<br>${esc(p.note)}` : ""}</span></div>`; }).join("") || `<p class="empty">${T.noPens}</p>`}</section>
  ${formCard("f-flock", T.recordChange, `
    <form data-form="flock" data-id="${rec ? esc(rec.id) : ""}">
      ${editBar(rec, rec ? `${T.flockKind[rec.kind] || rec.kind}: ${rec.count}` : "")}
      <label>${T.date}${dateInput("fl-date", "date", { value: rec && rec.date })}</label>
      <label class="full">${T.pen}<select id="fl-pen" name="penId">${penOptions(biggestPen(), "", rec && rec.penId)}</select></label>
      <label>${T.whatHappened}<select id="fl-kind" name="kind">${optList([["death", T.kindDeath], ["sold", T.kindSold], ["bought", T.kindBought], ["moved", T.kindMoved]], rec ? rec.kind : "death")}</select></label>
      <label>${T.howMany}<input type="number" id="fl-count" name="count" min="1" inputmode="numeric" value="${rec ? esc(rec.count) : ""}" required></label>
      <label>${T.movedTo}<select id="fl-to" name="toPen"><option value="">${T.notMoving}</option>${penOptions(null, "", rec && rec.toPen)}</select></label>
      <label>${T.amountIfSold}<input type="number" id="fl-amt" name="amount" min="0" inputmode="numeric" value="${rec && rec.amount != null ? esc(rec.amount) : ""}"></label>
      <label class="full">${T.note}<input id="fl-note" name="note" placeholder="${T.notePlaceholder}" value="${rec ? esc(rec.note || "") : ""}"></label>
      ${saveBtn(rec, T.save)}
    </form>`, true)}
  <section class="panel">
    <div class="row"><h3>${T.eggs}</h3>${st.eggsOn ? `<span class="pill">${T.laying}</span>` : `<span class="pill m">${T.notLaying}</span>`}</div>
    ${st.eggsOn ? `
      <div class="grid"><div class="stat"><span class="v">${lay.collected}</span><span class="l">${T.eggsWeek}</span></div>
      <div class="stat"><span class="v">${lay.rate == null ? "—" : lay.rate.toFixed(0) + "%"}</span><span class="l">${T.layingRateFn(hens)}</span></div></div>
      <form data-form="eggs">
        <label>${T.date}${dateInput("eg-date", "date")}</label>
        <label>${T.collected}<input type="number" id="eg-col" name="collected" min="0" inputmode="numeric" required></label>
        <label>${T.broken}<input type="number" id="eg-brk" name="broken" min="0" inputmode="numeric"></label>
        <button class="btn">${T.saveEggs}</button>
      </form>
      ${listOf(S.eggs, "eggs", e => ({ t: T.eggRowFn(e.collected, e.broken), s: fmt(e.date), k: "egg" }))}`
    : `<p class="muted" style="margin:0;font-size:.9rem">${T.notLayingBodyFn(firstLay ? fmt(firstLay) : "")}</p>`}
  </section>
  <section class="panel"><h3>${T.flockHistory}</h3>${listOf(S.flock, "flock", e => ({ t: `${T.flockKind[e.kind] || e.kind}: ${e.count} · ${penName(e.penId)}${e.kind === "moved" ? " → " + penName(e.toPen) : ""}`, s: `${fmt(e.date)}${e.note ? " · " + e.note : ""}`, a: e.amount ? KES(e.amount) : "", k: e.kind }))}</section>`;
}

function feed() {
  const { st, rates, growers, maize, mix, gs, ms } = feedState();
  const fr = editRec("feed"), recBuy = fr && fr.kind === "buy" ? fr : null, recCheck = fr && fr.kind === "check" ? fr : null;
  const birds = C.totalBirds(S.pens, S.flock) || 1;
  const low = gs === "low" || gs === "out";
  const statCard = (level, status, label, cls) => `<div class="stat card"><span class="v">${n1(level.days)}</span><span class="l">${label}</span>${bar(level, st.mixDays, cls + (status === "low" || status === "out" ? " low" : ""))}<span class="l">${level.kg.toFixed(0)} kg · ${level.days >= 1 ? T.runsOut.toLowerCase() + " " + fmt(C.addDays(TODAY, Math.floor(level.days))) : T.today}</span></div>`;
  return `
  <div class="hero ${low ? "low" : ""}">${T.growersMash} · ${growers.kg.toFixed(0)} kg ${T.left}<small>${growers.any ? (low ? T.buyByFn(buyBy(growers)) : T.daysAtRateFn(n1(growers.days), n1(growers.rate)).replace(/<\/?b>/g, "")) : T.noFeedYet}</small></div>
  <section class="grid" style="grid-template-columns:1fr 1fr">
    ${statCard(growers, gs, T.daysOfGrowers, "")}
    ${maize.any ? statCard(maize, ms, T.daysOfMaize, "maize") : `<div class="stat card"><span class="l">${T.noMaizeYet}</span></div>`}
  </section>
  ${mixingPanel(mix, rates, birds)}
  <p class="muted" style="margin:0 4px;font-size:.85rem">${rates.measured ? T.mixByBatches : esc(T.feedExplainFn(st.bagKg, st.maizeKg, st.bagKg + st.maizeKg, st.mixDays, n1(rates.growers), n1(rates.maize), n1(rates.mix), Math.round(rates.mix * 1000 / birds), Math.round(rates.growers * 1000 / birds)))}</p>
  ${formCard("f-buy", T.boughtFeed, `
    <form data-form="feedbuy" data-id="${recBuy ? esc(recBuy.id) : ""}">
      ${editBar(recBuy, recBuy ? C.feedLabel(recBuy) : "")}
      <label>${T.date}${dateInput("fb-date", "date", { value: recBuy && recBuy.date })}</label>
      <label>${T.feedType}<select id="fb-item" name="item">${optList(Object.entries(C.FEED_ITEMS), recBuy ? recBuy.item : "growers")}</select></label>
      <label>${T.bags}<input type="number" id="fb-bags" name="bags" min="0" step="0.5" inputmode="decimal" value="${recBuy && recBuy.bags != null ? esc(recBuy.bags) : ""}" required></label>
      <label>${T.totalKg}<input type="number" id="fb-kg" name="kg" min="0" step="0.5" inputmode="decimal" value="${recBuy && recBuy.kg != null ? esc(recBuy.kg) : ""}" required></label>
      <label>${T.totalCost}<input type="number" id="fb-cost" name="cost" min="0" value="${recBuy ? (recBuy.cost != null ? esc(recBuy.cost) : "") : st.bagPrice}" inputmode="numeric"></label>
      <label>${T.supplier}<input id="fb-sup" name="supplier" value="${recBuy ? esc(recBuy.supplier || "") : ""}"></label>
      <label class="full">${T.feedNote}<input id="fb-note" name="note" value="${recBuy ? esc(recBuy.note || "") : ""}"></label>
      ${saveBtn(recBuy, T.savePurchase)}
    </form>`, !!recBuy)}
  ${formCard("f-check", T.stockCheck, `
    <p class="muted" style="margin:0;font-size:.85rem">${T.stockCheckBody}</p>
    <form data-form="feedcheck" data-id="${recCheck ? esc(recCheck.id) : ""}">
      ${editBar(recCheck, recCheck ? C.feedLabel(recCheck) : "")}
      <label>${T.date}${dateInput("fc-date", "date", { value: recCheck && recCheck.date })}</label>
      <label>${T.feedType}<select id="fc-item" name="item">${optList([["growers", T.growersMash], ["maize", T.crushedMaize]], recCheck ? recCheck.item : "growers")}</select></label>
      <label>${T.kgLeft}<input type="number" id="fc-kg" name="kg" min="0" step="0.5" inputmode="decimal" value="${recCheck && recCheck.kg != null ? esc(recCheck.kg) : ""}" required></label>
      <label class="full">${T.feedNote}<input id="fc-note" name="note" value="${recCheck ? esc(recCheck.note || "") : ""}"></label>
      ${saveBtn(recCheck, T.saveCheck)}
    </form>`, !!recCheck)}
  <section class="panel"><h3>${T.feedHistory}</h3>${listOf(S.feed, "feed", f => ({ t: C.feedLabel(f), s: fmt(f.date), a: f.cost ? KES(f.cost) : "", k: f.kind }))}</section>`;
}

function mixingPanel(mix, rates, birds) {
  const m = rates.mixStats, last = m && m.last;
  const fr = editRec("feed"), rec = fr && fr.kind === "mix" ? fr : null;
  const defG = rec ? Number(rec.growersKg) || "" : last ? Number(last.growersKg) || "" : 30, defM = rec ? Number(rec.maizeKg) || "" : last ? Number(last.maizeKg) || "" : 10;
  return `
  <section class="panel">
    <div class="row"><h3>${T.mixing}</h3>${m ? `<span class="pill">${Math.round(m.growersShare * 100)}% ${T.growersMash.toLowerCase()}</span>` : ""}</div>
    ${mix.any ? `<div class="row"><div><div class="stat" style="padding:0;background:none"><span class="v">${mix.kg.toFixed(0)} kg</span><span class="l">${T.mixOnHand}${rates.measured ? " · " + n1(mix.days) + " " + T.daysWord : ""}</span></div></div>
      ${rates.measured ? `<div style="text-align:right"><div class="stat" style="padding:0;background:none;align-items:flex-end"><span class="v">${n1(rates.mix)} kg</span><span class="l">${T.aDayPerBirdFn(Math.round(rates.mix * 1000 / Math.max(birds, 1)))}</span></div></div>` : ""}</div>
    <p class="muted" style="margin:0;font-size:.85rem">${T.lastMixFn(m.lastKg, fmt(last.date))}. ${rates.measured ? T.batchLastsFn(n1(m.daysPerBatch)) : T.mixNoRate}</p>` : ""}
    ${formCard("f-mix", T.logBatch, `
    <form data-form="feedmix" data-id="${rec ? esc(rec.id) : ""}">
      ${editBar(rec, rec ? C.feedLabel(rec) : "")}
      <label>${T.date}${dateInput("fm-date", "date", { value: rec && rec.date })}</label>
      <label>${T.mixGrowers}<input type="number" id="fm-growers" name="growersKg" min="0" step="0.5" value="${defG}" inputmode="decimal" required></label>
      <label>${T.mixMaize}<input type="number" id="fm-maize" name="maizeKg" min="0" step="0.5" value="${defM}" inputmode="decimal" required></label>
      <label class="full">${T.feedNote}<input id="fm-note" name="note" value="${rec ? esc(rec.note || "") : ""}"></label>
      ${saveBtn(rec, T.saveMix)}
    </form>`, !mix.any || !!rec).replace('class="panel"', 'class="panel" style="padding:0;box-shadow:none;gap:10px"')}
  </section>`;
}

function money() {
  const rows = C.moneyRows(S.money, S.feed, S.flock, penName);
  const m = C.totals(rows, r => C.monthKey(r.date) === C.monthKey(TODAY)), all = C.totals(rows);
  const rep = reportData(), rec = editRec("money");
  const opt = c => `<option ${sel(c, rec && rec.category)}>${esc(c)}</option>`;
  return `
  ${insightPanel()}
  ${reportPanel(false)}
  <section class="grid" style="grid-template-columns:1fr 1fr">
    <div class="stat card"><span class="v kes" style="color:var(--g)">${KES(m.in)}</span><span class="l">${T.inMonth}</span></div>
    <div class="stat card"><span class="v kes" style="color:var(--red)">${KES(m.out)}</span><span class="l">${T.outMonth}</span></div>
    <div class="stat card"><span class="v kes">${KES(all.net)}</span><span class="l">${T.profit}</span></div>
    <div class="stat card"><span class="v kes">${rep.money.toRecoverPerBird == null ? "—" : KES(rep.money.toRecoverPerBird)}</span><span class="l">${T.toRecover}</span></div>
  </section>
  ${formCard("f-money", T.addMoney, `
    <form data-form="money" data-id="${rec ? esc(rec.id) : ""}">
      ${editBar(rec, rec ? `${rec.category} ${KES(rec.amount)}` : "")}
      <label>${T.date}${dateInput("mo-date", "date", { value: rec && rec.date })}</label>
      <label>${T.category}<select id="mo-cat" name="category">
        <optgroup label="${T.groupOut}">${C.MANUAL_COST_CATEGORIES.map(opt).join("")}</optgroup>
        <optgroup label="${T.groupIn}">${C.MANUAL_INCOME_CATEGORIES.map(opt).join("")}</optgroup></select></label>
      <label>${T.amount}<input type="number" id="mo-amt" name="amount" min="0" inputmode="numeric" value="${rec && rec.amount != null ? esc(rec.amount) : ""}" required></label>
      <label class="full">${T.note}<input id="mo-note" name="note" value="${rec ? esc(rec.note || "") : ""}"></label>
      ${saveBtn(rec, T.save)}
    </form>
    <p class="muted" style="margin:0;font-size:.85rem">${T.autoNote}</p>`, true)}
  <section class="panel"><div class="row"><h3>${T.allEntries}</h3><span class="muted" style="font-size:.85rem">${T.costPerBird}: ${rep.money.costPerBirdRaised == null ? "—" : KES(rep.money.costPerBirdRaised)}</span></div>
    <div class="list">${rows.length ? rows.slice(0, 200).map(r => `<div class="item">${thumb(r.dir)}<div class="t"><b>${esc(r.category)}</b><span>${fmt(r.date)}${r.note ? " · " + esc(r.note) : ""}</span></div><span class="amt ${r.dir}">${r.dir === "in" ? "+" : "−"}${KES(r.amount)}</span>${r.src === "money" ? `<button class="del" data-editrec="money" data-id="${esc(r.id)}">${T.edit}</button>` + delBtn("money", r.id, r.category + " " + KES(r.amount)) : ""}</div>`).join("") : `<p class="empty">${T.noEntries}</p>`}</div>
  </section>`;
}

function care() {
  const due = S.health.filter(h => h.status === "due").sort((a, b) => a.date < b.date ? -1 : 1);
  const done = S.health.filter(h => h.status !== "due");
  const notes = settings().notes;
  const next = due[0], rec = editRec("health");
  const dailyNotes = Object.entries(S.checklistDocs).filter(([, d]) => d.note).map(([date, d]) => ({ id: "day:" + date, date, kind: "Daily note", name: d.note, penId: "all" }));
  const timeline = [...done, ...dailyNotes];
  return `
  ${next ? `<section class="panel g"><div class="row"><div><div class="l">${T.comingUp}</div><div style="font-weight:800;font-size:1.05rem;margin-top:2px">${esc(next.kind)}: ${esc(next.name)}</div><div class="l">${esc(penName(next.penId))} · ${fmt(next.date)}</div></div><span class="pill w">${C.daysBetween(TODAY, next.date) < 0 ? T.overdue : T.inDaysFn(C.daysBetween(TODAY, next.date))}</span></div>
    <div class="row" style="justify-content:flex-start"><button class="btn small" style="background:#fff;color:var(--g)" data-done="${esc(next.id)}">${T.markDone}</button></div></section>` : ""}
  ${issuesPanel()}
  ${checklistPanel()}
  ${formCard("f-health", T.health, `
    <form data-form="health" data-id="${rec ? esc(rec.id) : ""}">
      ${editBar(rec, rec ? `${rec.kind}: ${rec.name}` : "")}
      <label>${T.date}${dateInput("he-date", "date", { future: true, value: rec && rec.date })}</label>
      <label>${T.pen}<select id="he-pen" name="penId">${penOptions(biggestPen(), `<option value="all" ${sel("all", rec && rec.penId)}>${T.allPens}</option>`, rec && rec.penId)}</select></label>
      <label>${T.kind}<select id="he-kind" name="kind">${T.kinds.map(k => `<option ${sel(k, rec && rec.kind)}>${k}</option>`).join("")}</select></label>
      <label>${T.status}<select id="he-status" name="status">${optList([["done", T.statusDone], ["due", T.statusDue]], rec ? (rec.status === "due" ? "due" : "done") : "done")}</select></label>
      <label class="full">${T.what}<input id="he-name" name="name" value="${rec ? esc(rec.name || "") : ""}" required></label>
      ${saveBtn(rec, T.save)}
    </form>`, !!rec)}
  ${due.length > 1 ? `<section class="panel"><h3>${T.comingUp}</h3>
    <div class="list">${due.slice(1).map(h => `<div class="item">${thumb(h.kind)}<div class="t"><b>${esc(h.kind)}: ${esc(h.name)}</b><span>${esc(penName(h.penId))} · ${fmt(h.date)}${C.daysBetween(TODAY, h.date) < 0 ? " · " + T.overdue : ""}</span></div><button class="btn small ghost" data-done="${esc(h.id)}">${T.markDone}</button>${delBtn("health", h.id, h.name)}</div>`).join("")}</div>
  </section>` : ""}
  ${notes ? `<details class="panel" id="f-notes"><summary><div class="row"><h3>${T.farmNotes}</h3></div></summary><p class="muted" style="white-space:pre-line;margin:0;font-size:.9rem">${esc(notes)}</p></details>` : ""}
  <section class="panel"><h3>${T.notesTimeline}</h3>${listOf(timeline, "health", h => ({ t: `${fmt(h.date)} · ${h.kind}`, s: `${h.name}${h.penId && h.penId !== "all" ? " · " + penName(h.penId) : ""}`, k: h.kind, nodel: String(h.id).startsWith("day:") }))}</section>`;
}

function setup() {
  const st = settings();
  const ep = editingPen ? S.pens.find(p => p.id === editingPen) : null;
  const v = (k, d = "") => esc(ep ? (ep[k] ?? d) : d);
  return `
  <section class="panel"><h3>${T.theme.title}</h3>
    <div class="swatches">${Object.entries(THEMES).map(([k, t]) => `<button type="button" class="swatch ${k === theme ? "on" : ""}" data-swatch="${k}" aria-pressed="${k === theme}" style="--sw-bg:${t.bg};--sw-g:${t.g};--sw-gold:${t.gold};--sw-ink:${t.ink}"><span class="dot"></span><span class="n">${esc(T.themeNames[k] || k)}</span></button>`).join("")}</div>
    <p class="muted" style="font-size:.8rem;margin:0">${T.theme.body}</p>
  </section>
  <section class="panel"><h3>${T.farmSettings}</h3>
    <form data-form="settings">
      <label>${T.recordsStart}<input type="date" id="se-start" name="startDate" value="${esc(st.startDate)}" max="${TODAY}" required></label>
      <label>${T.cockSaleDate}<input type="date" id="se-sale" name="saleDate" value="${esc(st.saleDate)}"></label>
      <label>${T.bagSize}<input type="number" id="se-bagkg" name="bagKg" min="1" step="0.5" value="${st.bagKg}" inputmode="decimal" required></label>
      <label>${T.bagPrice}<input type="number" id="se-price" name="bagPrice" min="0" value="${st.bagPrice}" inputmode="numeric"></label>
      <label>${T.maizePerBag}<input type="number" id="se-maize" name="maizeKg" min="0" step="0.5" value="${st.maizeKg}" inputmode="decimal"></label>
      <label>${T.mixDays}<input type="number" id="se-days" name="mixDays" min="0.5" step="0.5" value="${st.mixDays}" inputmode="decimal" required></label>
      <label>${T.lowDaysLabel}<input type="number" id="se-low" name="lowDays" min="0" step="0.5" value="${st.lowDays}" inputmode="decimal"></label>
      <label class="full chk"><input type="checkbox" id="se-eggs" name="eggsOn" ${st.eggsOn ? "checked" : ""}>${T.eggsOnLabel}</label>
      <label class="full">${T.checklistLabel}<textarea id="se-checklist" name="checklist" rows="7">${esc((Array.isArray(st.checklist) && st.checklist.length ? st.checklist : C.DEFAULT_CHECKLIST).join("\n"))}</textarea><span class="muted">${T.checklistHelp}</span></label>
      <label class="full">${T.notesLabel}<textarea id="se-notes" name="notes" rows="8">${esc(st.notes || "")}</textarea></label>
      <button class="btn full">${T.saveSettings}</button>
    </form>
  </section>
  <section class="panel"><h3>${T.pens}</h3>
    <div class="list">${S.pens.map(p => `<div class="item"><div class="t"><b>${esc(p.name)}</b><span>${p.archived ? T.archived + " · " : ""}${T.penStartedFn(p.startCount, fmt(p.startDate))}${p.hens ? " · " + T.hensFn(p.hens) : ""}${p.hatchDate ? " · " + T.hatchedFn(fmt(p.hatchDate)) : ""}</span></div><button class="btn small ghost" data-edit="${esc(p.id)}">${T.edit}</button>${delBtn("pens", p.id, p.name)}</div>`).join("") || `<p class="empty">${T.noPens}</p>`}</div>
    <form data-form="pen" data-id="${ep ? esc(ep.id) : ""}">
      <label>${T.penName}<input id="pe-name" name="name" value="${v("name")}" required></label>
      <label>${T.birdsAtStart}<input type="number" id="pe-count" name="startCount" min="0" inputmode="numeric" value="${v("startCount")}" required></label>
      <label>${T.startDate}<input type="date" id="pe-start" name="startDate" value="${v("startDate", TODAY)}" max="${TODAY}" required></label>
      <label>${T.hensInPen}<input type="number" id="pe-hens" name="hens" min="0" inputmode="numeric" value="${v("hens")}"></label>
      <label>${T.hatchDate}<input type="date" id="pe-hatch" name="hatchDate" value="${v("hatchDate")}" max="${TODAY}"></label>
      <label class="full">${T.note}<input id="pe-note" name="note" value="${v("note")}"></label>
      <div class="full row"><button class="btn ${ep ? "" : "ghost"}">${ep ? T.savePen : T.addPen}</button>${ep ? `<button type="button" class="btn ghost" data-cancel-edit>${T.cancel}</button>` : ""}</div>
    </form>
  </section>
  ${(S.farm.historyVersion || 0) < HISTORY_VERSION ? `<section class="panel"><h3>${T.historyTitle}</h3><p class="muted" style="margin:0">${T.historyBody}</p><button class="btn" id="history">${T.historyBtn}</button></section>` : ""}
  <section class="panel"><h3>${T.backup}</h3>
    <p class="muted" style="margin:0">${T.backupBody}</p>
    <button class="btn ghost" id="backup">${T.backupBtn}</button>
  </section>
  ${VAPID_KEY ? `<section class="panel"><h3>${T.reminders}</h3><p class="muted" style="margin:0;font-size:.9rem">${T.remindersBody}</p>
    ${pushToken ? `<p class="alert ok" style="margin:0">${T.remindersActive}</p><button class="btn ghost" id="push-off">${T.remindersOff}</button>` : `<button class="btn" id="push-on">${T.remindersOn}</button>`}
  </section>` : ""}
  <section class="panel"><h3>${T.install}</h3><p class="muted" style="margin:0">${T.installBody}</p></section>
  <section class="panel"><h3>${T.account}</h3>
    <div class="row"><span class="muted">${esc(T.signedInAsFn(S.user.email))}</span><button class="btn small ghost" id="signout">${T.signOut}</button></div>
    <p class="muted" style="margin:0;font-size:.8rem">${T.version} ${APP_VERSION}</p>
  </section>`;
}

const delBtn = (c, id, title = "") => `<button class="del" data-del="${c}" data-id="${esc(id)}" data-title="${esc(String(title).slice(0, 40))}">${T.delete}</button>`;
function listOf(arr, c, f) {
  const rows = arr.slice().sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
  if (!rows.length) return `<p class="empty">${T.nothingRecorded}</p>`;
  return `<div class="list">${rows.slice(0, 100).map(x => { const r = f(x); return `<div class="item">${thumb(r.k)}<div class="t"><b>${esc(r.t)}</b><span>${esc(r.s)}</span></div>${r.a ? `<span class="amt">${esc(r.a)}</span>` : ""}${r.nodel ? "" : `<button class="del" data-editrec="${c}" data-id="${esc(x.id)}">${T.edit}</button>` + delBtn(c, x.id, r.t)}</div>`; }).join("")}</div>`;
}

/* ---------- farm summary (Claude) ---------- */
let showInsight = false;   // the summary stays hidden behind its button until asked for
function insightPanel() {
  const I = T.insight, latest = S.insights[0], f = S.insightFlag;
  const pending = f.requested && (!f.lastRun || f.requested > f.lastRun);
  if (!showInsight) return `<section class="panel" style="padding-top:0"><div class="row"><button class="btn ghost" id="show-insight" style="width:100%">${I.show}</button></div></section>`;
  const para = t => String(t).split(/\n+/).map(l => /^(How it's going|What changed this week|Watch|Suggestions)$/i.test(l.trim()) ? `<h3 style="margin-top:10px">${esc(l)}</h3>` : `<p style="margin:0 0 6px;font-size:.95rem;line-height:1.5">${esc(l)}</p>`).join("");
  return `<section class="panel"><div class="row"><h3>${I.title}</h3>${latest ? `<span class="muted" style="font-size:.78rem">${I.writtenFn(fmt(latest.date), latest.why)}</span>` : ""}</div>
    ${latest ? `<div>${para(latest.text)}</div>` : `<p class="empty">${I.none}</p>`}
    <p class="muted" style="font-size:.8rem;margin:0">${I.body}</p>
    ${pending ? `<p class="alert warn" style="margin:0">${I.pending}</p>` : `<button class="btn ghost" id="ask-insight">${I.ask}</button>`}
    <div class="row" style="justify-content:flex-end"><button class="btn link" id="hide-insight">${I.hide}</button></div>
  </section>`;
}

/* ---------- business health ---------- */
const reportData = () => C.report({ ...S, settings: settings() }, TODAY, penName);
function reportPanel(sunday) {
  const r = reportData(), R = T.report, cats = Object.entries(r.money.byCategory).sort((a, b) => b[1] - a[1]);
  const stat = (v, l) => `<div class="stat"><span class="v kes">${v}</span><span class="l">${l}</span></div>`;
  return `<details class="panel" ${sunday ? "open" : ""}>
    <summary><div class="row"><h2>${R.title}</h2><span class="muted">${R.weekOf(fmt(TODAY))}</span></div></summary>
    ${sunday ? `<div class="alert ok">${R.sunday}</div>` : ""}
    <h3>${R.flock}</h3>
    <div class="grid">${stat(r.alive, R.alive)}${stat(`${r.died} <small class="muted">(${r.mortality.toFixed(1)}%)</small>`, R.died + " · " + R.mortality)}${stat(r.sold, R.sold)}${stat(r.ageWeeks == null ? "—" : R.weeksFn(r.ageWeeks), R.age)}</div>
    <p class="muted" style="margin:0">${R.thisWeek}: ${R.diedSoldFn(r.diedThisWeek, r.soldThisWeek)}. ${r.pens.map(p => `${esc(p.name)} ${p.count}`).join(" · ")}.${r.daysToSale != null ? ` ${R.saleIn} ${r.daysToSale} ${T.daysFn(r.daysToSale).replace(/^\d+ /, "")} (${fmt(r.saleDate)}).` : ""}</p>
    <h3>${R.money}</h3>
    <div class="grid">${stat(KES(r.money.all.in), R.inAll)}${stat(KES(r.money.all.out), R.outAll)}${stat(KES(r.money.all.net), R.netAll)}${stat(r.money.toRecoverPerBird == null ? "—" : KES(r.money.toRecoverPerBird), R.toRecover)}${stat(r.money.costPerBirdRaised == null ? "—" : KES(r.money.costPerBirdRaised), R.costPerBird)}
      ${stat(KES(r.money.week.in), R.inWeek)}${stat(KES(r.money.week.out), R.outWeek)}${stat(KES(r.money.month.in), R.inMonth)}${stat(KES(r.money.month.out), R.outMonth)}</div>
    <p class="muted" style="margin:0">${r.money.perBirdSold != null ? `${R.perBirdSold}: ${KES(r.money.perBirdSold)}. ` : ""}${R.byCategory}: ${cats.length ? cats.map(([c, v]) => `${esc(c)} ${KES(v)}`).join(" · ") : "—"}.</p>
    <h3>${R.feed}</h3>
    <p class="muted" style="margin:0">${R.growersLeftFn(r.feed.growers.kg.toFixed(0), n1(r.feed.growers.days))}. ${r.feed.maize.any ? R.maizeLeftFn(r.feed.maize.kg.toFixed(0), n1(r.feed.maize.days)) : R.noMaize}. ${R.feedCostFn(KES(r.feed.feedCostPerDay), r.feed.feedCostPerBirdDay == null ? "—" : KES2(r.feed.feedCostPerBirdDay))}.</p>
    <h3>${R.care}</h3>
    <p class="muted" style="margin:0">${R.checklistFn(r.daysComplete, r.daysRecorded)}. ${R.due}: ${r.due.length ? r.due.map(h => `${esc(h.name)} (${fmt(h.date)})`).join(", ") : R.nothingDue}. ${R.notesWeek}: ${r.notesThisWeek.length ? r.notesThisWeek.map(h => `${fmt(h.date)} ${esc(h.name)}`).join("; ") : R.noNotes}.</p>
    ${r.eggsOn ? `<h3>${R.eggs}</h3><p class="muted" style="margin:0">${R.layingFn(r.laying.collected, r.laying.rate == null ? "—" : r.laying.rate.toFixed(0) + "%")}</p>` : (r.firstLay ? `<p class="muted" style="margin:0">${R.firstLayFn(fmt(r.firstLay))}</p>` : "")}
    <p class="status" style="text-align:left">${R.gaps}</p>
    <div class="row"><button class="btn ghost" id="share">${R.share}</button></div>
  </details>`;
}
function reportText() {
  const r = reportData(), R = T.report, L = [];
  L.push(`${T.appName}: ${R.title}, ${R.weekOf(fmt(TODAY))}`, "");
  L.push(`${R.flock}: ${r.alive} ${R.alive.toLowerCase()}. ${R.arrived} ${r.arrived}, ${R.sold.toLowerCase()} ${r.sold}, ${R.died.toLowerCase()} ${r.died} (${R.mortality.toLowerCase()} ${r.mortality.toFixed(1)}%). ${R.thisWeek}: ${R.diedSoldFn(r.diedThisWeek, r.soldThisWeek)}.`);
  L.push(r.pens.map(p => `${p.name}: ${p.count}`).join("; ") + (r.ageWeeks != null ? `. ${R.age} ${R.weeksFn(r.ageWeeks)}.` : "."));
  if (r.daysToSale != null) L.push(`${R.saleIn} ${r.daysToSale} days (${fmt(r.saleDate)}).`);
  L.push("", `${R.money}: ${R.inAll.toLowerCase()} ${KES(r.money.all.in)}, ${R.outAll.toLowerCase()} ${KES(r.money.all.out)}, ${R.netAll.toLowerCase()} ${KES(r.money.all.net)}.`);
  L.push(`${R.thisWeek}: in ${KES(r.money.week.in)}, out ${KES(r.money.week.out)}. This month: in ${KES(r.money.month.in)}, out ${KES(r.money.month.out)}.`);
  if (r.money.toRecoverPerBird != null) L.push(`${R.toRecover}: ${KES(r.money.toRecoverPerBird)} (${KES(r.money.toRecover)} in all).`);
  if (r.money.costPerBirdRaised != null) L.push(`${R.costPerBird}: ${KES(r.money.costPerBirdRaised)}.` + (r.money.perBirdSold != null ? ` ${R.perBirdSold}: ${KES(r.money.perBirdSold)}.` : ""));
  const cats = Object.entries(r.money.byCategory).sort((a, b) => b[1] - a[1]);
  if (cats.length) L.push(`${R.byCategory}: ${cats.map(([c, v]) => `${c} ${KES(v)}`).join(", ")}.`);
  L.push("", `${R.feed}: ${R.growersLeftFn(r.feed.growers.kg.toFixed(0), n1(r.feed.growers.days))}.${r.feed.rates.measured ? ` ${T.mixOnHand}: ${r.feed.mix.kg.toFixed(0)} kg, ${n1(r.feed.rates.mix)} kg a day.` : ""} ${r.feed.maize.any ? R.maizeLeftFn(r.feed.maize.kg.toFixed(0), n1(r.feed.maize.days)) : R.noMaize}. ${R.feedCostFn(KES(r.feed.feedCostPerDay), r.feed.feedCostPerBirdDay == null ? "—" : KES2(r.feed.feedCostPerBirdDay))}.`);
  L.push("", `${R.care}: ${R.checklistFn(r.daysComplete, r.daysRecorded)}. ${R.due}: ${r.due.length ? r.due.map(h => `${h.name} (${fmt(h.date)})`).join(", ") : R.nothingDue}.`);
  L.push(`${R.notesWeek}: ${r.notesThisWeek.length ? r.notesThisWeek.map(h => `${fmt(h.date)} ${h.name}`).join("; ") : R.noNotes}.`);
  if (r.eggsOn) L.push("", `${R.eggs}: ${R.layingFn(r.laying.collected, r.laying.rate == null ? "—" : r.laying.rate.toFixed(0) + "%")}.`);
  else if (r.firstLay) L.push("", R.firstLayFn(fmt(r.firstLay)));
  L.push("", R.gaps);
  return L.join("\n");
}
async function shareReport() {
  const text = reportText();
  try {
    if (navigator.share) { await navigator.share({ title: T.appName, text }); return; }
    await navigator.clipboard.writeText(text); flash(T.report.copied);
  } catch (e) { if (e && e.name !== "AbortError") { try { await navigator.clipboard.writeText(text); flash(T.report.copied); } catch (e2) { showErr(e2); } } }
}

/* ---------- events ---------- */
hdrEl.addEventListener("click", e => { const go = e.target.closest("[data-go]"); if (go) goTab(go.dataset.go); });
main.addEventListener("click", async e => {
  const t = e.target;
  if (t.id === "signin") return signIn();
  if (t.id === "signout") return fb.signOut(auth);
  if (t.id === "seed") { t.disabled = true; try { await applySeed(fb, db, FARM_ID); flash(T.flashSaved); } catch (err) { showErr(err); t.disabled = false; } return; }
  if (t.id === "backup") return backup();
  if (t.id === "push-on") return enablePush(t);
  const sw = t.closest("[data-swatch]");
  if (sw) { theme = applyTheme(sw.dataset.swatch); buzz(); render(); return; }
  if (t.id === "show-insight") { showInsight = true; buzz(); render(); return; }
  if (t.id === "hide-insight") { showInsight = false; render(); return; }
  if (t.id === "ask-insight") { t.disabled = true; fb.setDoc(fb.doc(farmRef, "flags", "insight"), { requested: new Date().toISOString(), requestedBy: S.user.email || "" }, { merge: true }).catch(showErr); flash(T.insight.requested); buzz(); return; }
  if (t.id === "push-off") return disablePush(t);
  if (t.id === "history") { t.disabled = true; try { await applyHistory(fb, db, FARM_ID, S.farm.historyVersion || 0, { notes: settings().notes }); flash(T.historyDone); } catch (err) { showErr(err); t.disabled = false; } return; }
  if (t.id === "share") return shareReport();
  const go = t.closest("[data-go]"); if (go) return goTab(go.dataset.go);
  const dis = t.closest("[data-dismiss]"); if (dis) { fb.setDoc(fb.doc(farmRef, "flags", "dismissed"), { [dis.dataset.dismiss]: true }, { merge: true }).catch(showErr); flash(T.issueFixed); return; }
  const fix = t.closest("[data-fix]");
  if (fix) {
    if (!fix.classList.contains("armed")) { fix.classList.add("armed"); fix.textContent = T.tapAgain; setTimeout(() => { if (fix.isConnected) render(); }, 4000); return; }
    if (fix.dataset.fix === "delete") del(fix.dataset.col, fix.dataset.id);
    else update(fix.dataset.col, fix.dataset.id, JSON.parse(fix.dataset.json || "{}"));
    return;
  }
  const ed = t.closest("[data-edit]"); if (ed) { editingPen = ed.dataset.edit; render(); document.getElementById("pe-name").focus(); return; }
  if (t.closest("[data-cancel-edit]")) { editingPen = null; editing = null; skipRestore = true; render(); return; }
  const er = t.closest("[data-editrec]");
  if (er) {
    editing = { col: er.dataset.editrec, id: er.dataset.id }; skipRestore = true; render();
    const f = main.querySelector(`form[data-id="${CSS.escape(er.dataset.id)}"]`);
    if (f) { const d = f.closest("details"); if (d) d.open = true; f.scrollIntoView({ behavior: "smooth", block: "start" }); const first = f.querySelector("input:not([type=date]),select"); if (first) first.focus({ preventScroll: true }); }
    return;
  }
  const d = t.closest("[data-del]");
  if (d) {
    if (d.dataset.del === "pens") {
      const pen = S.pens.find(p => p.id === d.dataset.id);
      const used = pen && (C.penCount(pen, S.flock) > 0 || S.flock.some(e => e.penId === pen.id || e.toPen === pen.id) || S.health.some(h => h.penId === pen.id));
      if (used) return flash(T.errPenInUse, true);
    }
    if (!d.classList.contains("armed")) { d.classList.add("armed"); d.textContent = T.confirmDeleteFn(d.dataset.title || ""); setTimeout(() => { if (d.isConnected) { d.classList.remove("armed"); d.textContent = T.delete; } }, 4000); return; }
    if (d.dataset.del === "pens" && editingPen === d.dataset.id) editingPen = null;
    return del(d.dataset.del, d.dataset.id);
  }
  const dn = t.closest("[data-done]");
  if (dn) { fb.updateDoc(fb.doc(farmRef, "health", dn.dataset.done), { status: "done", date: TODAY }).catch(showErr); flash(T.flashDone); }
});
main.addEventListener("change", e => {
  const c = e.target.closest("[data-chk]"); if (!c) return;
  buzz(c.checked ? 14 : 6); c.closest(".chk").classList.toggle("done", c.checked);
  fb.setDoc(fb.doc(farmRef, "checklist", TODAY), { [c.dataset.chk]: c.checked }, { merge: true }).catch(showErr);
});
main.addEventListener("change", e => {
  // A health record dated today or earlier is something done; a future date is something due.
  if (e.target.id === "he-date") { const st = document.getElementById("he-status"); if (st) st.value = e.target.value > TODAY ? "due" : "done"; }
});
main.addEventListener("input", e => {
  // Fill total kg from the number of growers bags.
  if (e.target.id === "fb-bags") { const kg = document.getElementById("fb-kg"), item = document.getElementById("fb-item"); if (kg && item && item.value === "growers") kg.value = e.target.value ? String(Number(e.target.value) * settings().bagKg) : ""; }
});
main.addEventListener("submit", e => {
  e.preventDefault();
  const form = e.target, k = form.dataset.form;
  if (form.dataset.busy) return; form.dataset.busy = "1"; setTimeout(() => { delete form.dataset.busy; }, 1500);
  const fd = Object.fromEntries(new FormData(form));
  const num = x => x === "" || x == null ? null : Number(x);
  const editId = form.dataset.id;
  // Editing an existing entry: update it in place instead of adding a new one.
  const save = (col, data) => { if (editId && k !== "pen") { update(col, editId, data); editing = null; skipRestore = true; render(); return true; } add(col, data); return false; };
  if (k === "flock") {
    if (fd.kind === "moved" && (!fd.toPen || fd.toPen === fd.penId)) return flash(T.errMove, true);
    if (save("flock", { date: fd.date, penId: fd.penId, kind: fd.kind, count: num(fd.count), toPen: fd.kind === "moved" ? fd.toPen : null, amount: (fd.kind === "sold" || fd.kind === "bought") ? num(fd.amount) : null, note: fd.note || "" })) return;
  } else if (k === "eggs") {
    add("eggs", { date: fd.date, collected: num(fd.collected), broken: num(fd.broken) || 0 });
  } else if (k === "feedbuy") {
    if (save("feed", { kind: "buy", date: fd.date, item: fd.item, bags: num(fd.bags), kg: num(fd.kg), cost: num(fd.cost), supplier: fd.supplier || "", note: fd.note || "" })) return;
  } else if (k === "feedcheck") {
    if (save("feed", { kind: "check", date: fd.date, item: fd.item, kg: num(fd.kg), note: fd.note || "" })) return;
  } else if (k === "feedmix") {
    if (!(num(fd.growersKg) > 0 || num(fd.maizeKg) > 0)) return flash(T.errSave, true);
    if (save("feed", { kind: "mix", date: fd.date, item: "mix", growersKg: num(fd.growersKg) || 0, maizeKg: num(fd.maizeKg) || 0, note: fd.note || "" })) return;
  } else if (k === "money") {
    const dir = C.INCOME_CATEGORIES.includes(fd.category) ? "in" : "out";
    if (save("money", { date: fd.date, dir, category: fd.category, amount: num(fd.amount), note: fd.note || "" })) return;
  } else if (k === "health") {
    if (save("health", { date: fd.date, penId: fd.penId, kind: fd.kind, status: fd.status, name: fd.name })) return;
  } else if (k === "pen") {
    const data = { name: fd.name, startCount: num(fd.startCount), hens: num(fd.hens) || 0, hatchDate: fd.hatchDate || "", startDate: fd.startDate || TODAY, note: fd.note || "" };
    if (form.dataset.id) { update("pens", form.dataset.id, data); editingPen = null; render(); return; }
    add("pens", { ...data, order: Math.max(0, ...S.pens.map(p => Number(p.order) || 0)) + 1 });
  } else if (k === "daynote") {
    fb.setDoc(fb.doc(farmRef, "checklist", TODAY), { note: String(fd.note || "").trim() }, { merge: true }).catch(showErr); flash(T.flashNote);
    return;
  } else if (k === "settings") {
    const checklist = String(fd.checklist || "").split("\n").map(l => l.trim()).filter(Boolean);
    const next = { ...settings(), startDate: fd.startDate, saleDate: fd.saleDate || "", bagKg: num(fd.bagKg), bagPrice: num(fd.bagPrice) || 0, maizeKg: num(fd.maizeKg) || 0, mixDays: num(fd.mixDays), lowDays: num(fd.lowDays) || 0, eggsOn: !!fd.eggsOn, checklist, notes: String(fd.notes || "").trim() };
    fb.setDoc(farmRef, { settings: next }, { merge: true }).catch(showErr); flash(T.flashSettings);
    return;
  }
  form.reset();
  const first = form.querySelector("input:not([type=date])"); if (first) first.focus();
});

function backup() {
  const byDate = arr => arr.slice().sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
  const n = x => x == null || x === "" ? "" : Number(x);
  const kindName = { death: "Died", sold: "Sold", bought: "Bought or hatched", moved: "Moved" };
  const sheets = [
    { name: "Summary", rows: [[T.report.title + ", " + fmt(TODAY)], ...reportText().split("\n").slice(2).map(l => [l])] },
    { name: "Birds", rows: [["Date", "What", "Pen", "To pen", "Count", "Amount KSh", "Note"],
      ...byDate(S.flock).map(e => [e.date, kindName[e.kind] || e.kind, penName(e.penId), e.kind === "moved" ? penName(e.toPen) : "", n(e.count), n(e.amount), e.note || ""])] },
    { name: "Feed", rows: [["Date", "Bought or check", "Feed", "Bags", "Kg", "Cost KSh", "Supplier", "Note"],
      ...byDate(S.feed).map(f => [f.date, { check: "Stock check", mix: "Mixed" }[f.kind] || "Bought", f.kind === "mix" ? `${n(f.growersKg)} kg growers + ${n(f.maizeKg)} kg maize` : C.FEED_ITEMS[f.item] || f.item, n(f.bags), f.kind === "mix" ? (Number(f.growersKg) || 0) + (Number(f.maizeKg) || 0) : n(f.kg), n(f.cost), f.supplier || "", f.note || ""])] },
    { name: "Money", rows: [["Date", "In or out", "Category", "Amount KSh", "Note", "Recorded on"],
      ...C.moneyRows(S.money, S.feed, S.flock, penName).map(r => [r.date, r.dir === "in" ? "In" : "Out", r.category, n(r.amount), r.note || "", { money: "Money tab", feed: "Feed tab", flock: "Birds tab" }[r.src]])] },
    { name: "Care", rows: [["Date", "Kind", "Status", "Pen", "What"],
      ...byDate(S.health).map(h => [h.date, h.kind, h.status === "due" ? "Due" : "Done", penName(h.penId), h.name])] },
    { name: "Eggs", rows: [["Date", "Collected", "Broken"], ...byDate(S.eggs).map(g => [g.date, n(g.collected), n(g.broken)])] },
    { name: "Pens", rows: [["Pen", "Birds now", "Start date", "Birds at start", "Hens", "Hatch date", "In use", "Note"],
      ...S.pens.map(p => [p.name, C.penCount(p, S.flock), p.startDate || "", n(p.startCount), n(p.hens), p.hatchDate || "", p.archived ? "No" : "Yes", p.note || ""])] },
    { name: "Checklist", rows: [["Date", "Done", "Of", "Ticked", "Note"],
      ...Object.keys(S.checklistDocs).sort().reverse().map(d => { const items = C.checklistFor(settings(), d), done = S.checklistDocs[d]; const t = items.filter(i => done[i.key]); return [d, t.length, items.length, t.map(i => i.text).join("; "), done.note || ""]; })] }
  ];
  const url = URL.createObjectURL(makeXlsx(sheets));
  const a = Object.assign(document.createElement("a"), { href: url, download: `oleraha-farm-book-${TODAY}.xlsx` });
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* ---------- boot ---------- */
if (CONFIGURED) {
  fb.getRedirectResult(auth).catch(e => { console.error(e); flash(T.signInFailed, true); });
  fb.onAuthStateChanged(auth, user => {
    S.user = user;
    if (!user) { unsubscribe(); S.ready = false; render(); return; }
    subscribe(); render(); setSync(T.connecting);
  });
  if (USE_EMULATORS) {
    // Test hook for the emulators only: sign in as any email without a Google popup.
    window.__oleraha = { S, signInAs: (email, verified = true) => fb.signInWithCredential(auth, fb.GoogleAuthProvider.credential(JSON.stringify({ sub: "uid-" + email, email, email_verified: verified }))) };
  }
} else {
  render();
}

// Roll over to the next day when the app is left open overnight.
function checkDay() { if (C.iso(new Date()) !== TODAY && !document.activeElement?.closest?.("form")) location.reload(); }
addEventListener("focus", checkDay); document.addEventListener("visibilitychange", () => { if (!document.hidden) checkDay(); }); setInterval(checkDay, 60000);

// Service worker: offline app shell and update notice.
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").then(reg => {
    swReg = reg; checkPush();
    reg.addEventListener("updatefound", () => {
      const nw = reg.installing; if (!nw || !navigator.serviceWorker.controller) return;
      nw.addEventListener("statechange", () => { if (nw.state === "activated") showUpdateToast(); });
    });
  }).catch(err => console.warn("Service worker not registered", err));
}
/* ---------- reminders (web push through Firebase Cloud Messaging) ---------- */
async function messaging() {
  if (!VAPID_KEY || !swReg || !(await fb.messagingSupported())) return null;
  return fb.getMessaging(app);
}
// If this phone already allowed notifications, pick up its token quietly so Setup shows the right state.
async function checkPush() {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const m = await messaging(); if (!m) return;
    pushToken = await fb.getToken(m, { vapidKey: VAPID_KEY, serviceWorkerRegistration: swReg });
    if (pushToken && S.user && farmRef) fb.setDoc(fb.doc(farmRef, "devices", pushToken), { email: S.user.email || "", name: firstName(), lastSeen: TODAY, agent: navigator.userAgent.slice(0, 120) }, { merge: true }).catch(() => {});
    if (tab === "setup") render();
  } catch (e) { console.warn("push check", e); }
}
async function enablePush(btn) {
  btn.disabled = true;
  try {
    if (!("Notification" in window)) return flash(T.remindersUnsupported, true);
    const m = await messaging(); if (!m) return flash(T.remindersUnsupported, true);
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return flash(T.remindersDenied, true);
    const token = await fb.getToken(m, { vapidKey: VAPID_KEY, serviceWorkerRegistration: swReg });
    if (!token) return flash(T.remindersFailed, true);
    await fb.setDoc(fb.doc(farmRef, "devices", token), { email: S.user.email || "", name: firstName(), created: new Date().toISOString(), lastSeen: TODAY, agent: navigator.userAgent.slice(0, 120) }, { merge: true });
    pushToken = token; flash(T.remindersSaved); render();
  } catch (e) { console.error(e); flash(T.remindersFailed, true); }
  finally { btn.disabled = false; }
}
async function disablePush(btn) {
  btn.disabled = true;
  try {
    const m = await messaging();
    if (pushToken) await fb.deleteDoc(fb.doc(farmRef, "devices", pushToken)).catch(() => {});
    if (m) await fb.deleteToken(m).catch(() => {});
    pushToken = null; flash(T.remindersRemoved); render();
  } finally { btn.disabled = false; }
}

function showUpdateToast() {
  if (document.querySelector(".toast")) return;
  const t = document.createElement("div"); t.className = "toast";
  t.innerHTML = `<span>${T.updated}</span><button type="button">Reload</button>`;
  t.querySelector("button").onclick = () => location.reload();
  document.body.appendChild(t);
}
