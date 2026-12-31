// Filled in by the build: every file the app needs, and a version made from their contents.
const files = self.__FILES__;
const cacheName = `offline-key-${self.__VERSION__}`;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(files.map((f) => new Request(f, { cache: "reload" })))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith("offline-key-") && n !== cacheName).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

/** Tabs from before versions were tracked can't answer. They'd go on dropping newer data, so load them afresh. */
const answered = new Set();
async function reloadOldTabs() {
  answered.clear();
  const tabs = await self.clients.matchAll({ type: "window" });
  for (const tab of tabs) tab.postMessage("who");
  await new Promise((done) => setTimeout(done, 1500));
  await Promise.all(tabs.filter((tab) => !answered.has(tab.id)).map((tab) => tab.navigate(tab.url).catch(() => {})));
}

self.addEventListener("message", (event) => {
  if (event.data === "update") self.skipWaiting();
  if (event.data === "current") answered.add(event.source?.id);
  if (event.data === "reload old tabs") event.waitUntil(reloadOldTabs());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const page = request.mode === "navigate" && new URL(request.url).pathname === new URL("./", location.href).pathname;
    const saved = await cache.match(page ? "./" : request, { ignoreSearch: page, ignoreVary: true });
    return saved ?? fetch(request);
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: "window" }).then((open) => (open[0] ? open[0].focus() : self.clients.openWindow("./"))));
});
