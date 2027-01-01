// Ouverture hors ligne de la PWA. Les marqueurs sont remplis par scripts/finish-web.mjs.
const CACHE = 'mealprep-__VERSION__';
const PRECACHE = [/* __PRECACHE__ */];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Page : réseau d'abord (les mises à jour apparaissent à l'ouverture), copie locale si le réseau manque ou traîne.
async function page(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(3000) });
    if (response.ok) return response;
  } catch {}
  return (await cache.match('/index.html')) ?? fetch(request);
}

async function asset(request) {
  return (await caches.match(request)) ?? fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // L'API est sur une autre adresse : jamais mise en cache.
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(request.mode === 'navigate' ? page(request) : asset(request));
});

// Rappels envoyés par le serveur (voir server/utils/sendReminders.js).
self.addEventListener('push', (event) => {
  const { title = 'MealPrep', body, url = '/', tag } = event.data?.json() ?? {};
  event.waitUntil(self.registration.showNotification(title, { body, tag, icon: '/apple-touch-icon.png', data: { url } }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url ?? '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async (windows) => {
      const [open] = windows;
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      return open.navigate(url).catch(() => {});
    })
  );
});
