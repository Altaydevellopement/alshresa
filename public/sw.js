/*
 * Service worker de l'Espace des 2 Rives.
 * 1. Affiche une page « Pas de connexion » quand le réseau est coupé.
 *    Il ne met AUCUNE donnée en cache (réservations, comptes, API Supabase) :
 *    tout passe toujours par le réseau, en direct.
 * 2. Affiche les notifications push envoyées par la fonction send-push et
 *    ouvre la bonne page quand on les touche.
 */
const CACHE = "e2r-offline-v3";
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("e2r-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  // Seules les navigations (ouverture d'une page) sont concernées
  if (request.mode !== "navigate") return;
  event.respondWith(
    fetch(request).catch(async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(OFFLINE_URL)) || Response.error();
    }),
  );
});

// ---------------------------------------------------------------------------
// Notifications push
// ---------------------------------------------------------------------------
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Espace des 2 Rives";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/images/icon-192.png",
      badge: "/images/badge-96.png",
      tag: data.tag || undefined,
      lang: "fr",
      data: { url: data.url || "/notifications" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Seulement des pages du site (chemin commençant par « / »)
  const path = typeof event.notification.data?.url === "string" && event.notification.data.url.startsWith("/")
    && !event.notification.data.url.startsWith("//")
    ? event.notification.data.url
    : "/notifications";
  const target = new URL(path, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      const win = wins.find((w) => w.url.startsWith(self.location.origin));
      if (win) {
        return win.focus().then(() => ("navigate" in win ? win.navigate(target) : undefined));
      }
      return self.clients.openWindow(target);
    }),
  );
});
