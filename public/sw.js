// Service worker: caches the app shell so the farm book opens with no signal.
// Firestore handles its own offline data; this only covers the page files.
// Bump VERSION whenever a file in SHELL changes.
const VERSION = "2026-12-08.5";
const CACHE = "oleraha-" + VERSION;
const SHELL = [
  "./", "index.html", "app.js", "calc.js", "strings.js", "seed.js", "xlsx.js", "themes.js", "firebase-config.js",
  "vendor/firebase.js", "manifest.webmanifest",
  "fonts/serif-400.woff2", "fonts/sans-400.woff2", "fonts/sans-500.woff2", "fonts/sans-600.woff2", "fonts/sans-700.woff2",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/icon-180.png", "icons/icon-1024.png"
];

self.addEventListener("install", e => {
  // cache: "reload" skips the browser HTTP cache so a new version never installs stale files.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Reminders arrive as web pushes from Firebase Cloud Messaging; show them and open the app on tap.
self.addEventListener("push", e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (err) { p = { notification: { body: e.data && e.data.text() } }; }
  const n = p.notification || {}, d = p.data || {};
  const title = n.title || d.title || "Oleraha Poultry";
  e.waitUntil(self.registration.showNotification(title, {
    body: n.body || d.body || "", icon: "icons/icon-192.png", badge: "icons/icon-192.png",
    tag: d.tag || "oleraha", renotify: true, data: { url: d.url || "./" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.location.href).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(self.location.origin));
    if (open) { open.navigate(url); return open.focus(); }
    return self.clients.openWindow(url);
  }));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;         // Firebase traffic goes straight through
  if (url.pathname.startsWith("/__/")) return;             // Firebase Hosting reserved paths (auth helpers)
  // Stale-while-revalidate: answer from cache at once, refresh in the background.
  e.respondWith(caches.open(CACHE).then(async cache => {
    const key = req.mode === "navigate" ? "./" : req;
    const cached = await cache.match(key);
    const fresh = fetch(req).then(res => { if (res.ok) cache.put(key, res.clone()); return res; }).catch(() => null);
    return cached || (await fresh) || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
  }));
});
