/* Only the public, empty application shell is stored. API and configuration requests pass through untouched. */
const CACHE_NAME = 'sportpayok-owner-ui-v10';
const SCOPE = new URL(self.registration.scope);
const SHELL_FILES = ['./index.html', './styles.css', './app.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const SHELL_URLS = SHELL_FILES.map((path) => new URL(path, SCOPE).href);
const INDEX_URL = new URL('./index.html', SCOPE).href;
const SHELL_PATHS = [new URL('./', SCOPE).pathname, new URL('./index.html', SCOPE).pathname];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(names.filter((name) => name.startsWith('sportpayok-owner-ui-') && name !== CACHE_NAME).map((name) => caches.delete(name)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== SCOPE.origin || url.hash) return;
  const isNavigation = request.mode === 'navigate' && SHELL_PATHS.includes(url.pathname);
  // Навігація з рядком запиту — це ярлик «Нові замовлення» з головного екрана, теж оболонка.
  if (!isNavigation && (url.search || !SHELL_URLS.includes(url.href))) return;
  const fallback = isNavigation ? INDEX_URL : url.href;
  event.respondWith(fetch(request).catch(async () => {
    const cached = await caches.match(fallback, { cacheName: CACHE_NAME });
    if (cached) return cached;
    throw new Error('Offline');
  }));
});
