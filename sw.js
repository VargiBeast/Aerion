// Branch publishing uses Jekyll. The standalone build writes the same script.
importScripts("./release/version.js");
const version = "aerion-" + self.aerionRevision;
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) =>
        c.addAll(
          [
            "./",
            "index.html",
            "style.css",
            "app.js",
            "icons.svg",
            "air.json",
            "app.webmanifest",
            "180.png",
            "192.png",
            "512.png",
            "dawn.webp",
            "horizon.webp",
            "manrope.woff2",
            "aviation.js",
            "flight.css",
            "LHR.webp",
            "HND.webp",
            "DXB.webp",
            "CPH.webp",
          ].map((path) => new Request(path, { cache: "reload" })),
        ),
      ),
  );
self.onmessage = (e) => {
  if (e.data === "update") self.skipWaiting();
};
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("aerion-") && k !== version)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => clients.claim()),
  );
self.onfetch = (e) => {
  let u = new URL(e.request.url);
  if (!u.href.startsWith(self.registration.scope) || e.request.method !== "GET")
    return;
  e.respondWith(
    caches.open(version).then(async (c) => {
      let hit = await c.match(e.request);
      if (hit) return hit;
      let r = await fetch(e.request);
      if (r.ok && /\.(js|jpg)$/.test(u.pathname))
        await c.put(e.request, r.clone());
      return r;
    }),
  );
};
