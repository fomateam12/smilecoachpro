const version = "scp-shell-20261226-4";
const shell = [
  "/",
  "/index.html",
  "/styles.css",
  "/app.mjs",
  "/lang/en.mjs",
  "/lang/tr.mjs",
  "/lib/coach.mjs",
  "/lib/vision.mjs",
  "/lib/camera.mjs",
  "/lib/icons.mjs",
  "/lib/photo.mjs",
  "/lib/review.mjs",
  "/assets/logo.svg",
  "/manifest.webmanifest",
  "/icon-180.png",
  "/icon-192.png",
  "/icon-512.png",
  ...[0, 1, 2, 3].map((i) => "/assets/portrait-" + i + ".webp"),
  ...["dm-sans", "manrope"].flatMap((font) =>
    ["latin", "latin-ext"].map(
      (sub) => "/assets/fonts/" + font + "-" + sub + "-wght-normal.woff2",
    ),
  ),
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(shell.map((url) => new Request(url, { cache: "reload" }))),
      ),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("scp-shell-") && key !== version)
            .map((k) => caches.delete(k)),
        ),
      ),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const path = url.pathname;
  if (!shell.includes(path) && !path.startsWith("/assets/vision/")) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(version);
      const hit = await cache.match(path);
      if (hit) return hit;
      const response = await fetch(e.request);
      if (response.ok && response.status === 200)
        try {
          await cache.put(path, response.clone());
        } catch {}
      return response;
    })(),
  );
});
