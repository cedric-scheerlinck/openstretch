// Lets the app open offline: the newest files when there is a connection, the saved copy when there isn't.
const FILES = [
  "./",
  "style.css",
  "stretches.js",
  "figure.js",
  "chimes.js",
  "app.js",
  "manifest.webmanifest",
  "icon.png",
  "font/outfit.woff2",
];
oninstall = (e) => {
  skipWaiting();
  e.waitUntil(caches.open("app").then((c) => c.addAll(FILES)));
};
onactivate = (e) => e.waitUntil(clients.claim());
onfetch = (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        const copy = r.clone();
        if (r.ok) e.waitUntil(caches.open("app").then((c) => c.put(e.request, copy)));
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
};
