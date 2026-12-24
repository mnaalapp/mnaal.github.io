/* Offline copy. Raise the version whenever a file changes. */
const V = 'mnaal-3', FILES = ['./', 'index.html', 'app.js', 'engine.js', 'share.js', 'astronomy.min.js', 'icon.svg', 'fonts/ml.woff2', 'fonts/latin.woff2', 'manifest.webmanifest'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request))); });
