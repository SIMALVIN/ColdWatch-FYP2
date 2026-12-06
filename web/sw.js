// ColdWatch service worker: app shell offline, network-first for everything else.
const C = "coldwatch-v19";
const SHELL = ["./", "index.html", "config.js", "assets/style.css", "assets/app.js", "assets/cw.js", "assets/i18n.js", "assets/foodkb.js",
  "assets/mascot.js", "assets/scene.js", "assets/support.js", "assets/export.js", "assets/tutorials.js", "assets/gmail-relay.txt", "vendor/chart.umd.js", "vendor/three/three.module.js", "vendor/three/addons/RoundedBoxGeometry.js",
  "vendor/three/addons/RoomEnvironment.js", "vendor/three/addons/OrbitControls.js", "icons/icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/download/")) return;   // never cache the APK
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
