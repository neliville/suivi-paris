// Service worker : permet d'installer l'app et d'ouvrir l'interface hors ligne.
// Stratégie "réseau d'abord" : quand le serveur tourne, on a toujours la dernière
// version ; sinon on sert la copie en cache. L'API n'est jamais mise en cache.
const CACHE = 'carnet-paris-v1';

const SHELL = [
  '/',
  '/index.html',
  '/css/app.css',
  '/fonts/archivo-variable.woff2',
  '/js/app.js',
  '/js/api.js',
  '/js/dom.js',
  '/js/views/dashboard.js',
  '/js/views/tickets.js',
  '/js/views/ticket-form.js',
  '/js/views/import.js',
  '/js/views/settings.js',
  '/shared/markets.js',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then((hit) => hit || caches.match('/index.html'))),
  );
});
