// Reserve PWA: cachea solo el shell; los datos on-chain siempre de red.
const CACHE = 'reserva-shell-v34';
const SHELL = ['./', 'index.html', 'core.js', 'logos.js', 'manifest.webmanifest', 'icon.svg', 'apple-touch-icon.png?v=34', 'icon-192.png?v=34', 'icon-512.png?v=34', 'lightweight-charts.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; // APIs/RPC: siempre red
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
