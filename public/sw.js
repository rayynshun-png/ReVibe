// Tombol popup lagu dikirim ke halaman; ketuk badan notifikasi untuk kembali ke Revibe.
self.addEventListener("notificationclick", (e) => {
  if (!e.action) e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    if (e.action) return list.forEach((c, i) => i || c.postMessage({ popup: e.action }));
    return list[0] ? list[0].focus() : clients.openWindow("./");
  }));
});

// Cangkang aplikasi disimpan supaya tetap bisa dibuka tanpa internet. Selalu coba jaringan dulu.
const CACHE = "revibe-v20";
const SHELL = ["./", "index.html", "style.css", "app.js", "extra.js", "island.js", "find.js", "popup.js", "lang.js", "more.js", "manifest.json", "icon.svg", "icon-192.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.includes("/api/")) return;
  e.respondWith(
    fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
