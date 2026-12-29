// Lets the app open offline: the newest files when there is a connection, the saved copy when there isn't.
// no-cache asks the server whether each file has changed. Otherwise the browser may keep an old one for ten minutes and mix it with new ones.
const FILES = [
  "./",
  "style.css",
  "stretches.js",
  "figure.js",
  "chimes.js",
  "mix.js",
  "app.js",
  "ending.js",
  "ending.css",
  "sky.js",
  "moves.js",
  "holds.js",
  "tune.js",
  "manifest.webmanifest",
  "icon.png",
  "icon-android.png",
  "qr.svg",
  "font/outfit.woff2",
];
oninstall = (e) => {
  skipWaiting();
  e.waitUntil(caches.open("app").then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "no-cache" })))));
};
onactivate = (e) => e.waitUntil(clients.claim());
onfetch = (e) => {
  if (e.request.method !== "GET") return;
  const name = e.request.url.split("?")[0]; // one saved copy of each file, whatever its v=
  e.respondWith(
    fetch(e.request, { cache: "no-cache" })
      .then((r) => {
        const copy = r.clone();
        if (r.ok) e.waitUntil(caches.open("app").then((c) => c.put(name, copy)));
        return r;
      })
      .catch(() => caches.match(name)),
  );
};
