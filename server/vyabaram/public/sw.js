const CACHE_NAME = 'vyabaram-app-v4';
const APP_SHELL = [
  '/vyabaram/',
  '/vyabaram/index.html',
  '/vyabaram/css/styles.css',
  '/vyabaram/js/i18n.js',
  '/vyabaram/js/api.js',
  '/vyabaram/js/app.js',
  '/vyabaram/assets/logo.jpg',
  '/vyabaram/assets/icon-192.png',
  '/vyabaram/assets/icon-512.png',
  '/vyabaram/manifest.json'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('vyabaram-') && k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.pathname.startsWith('/vyabaram/api/')) {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then(cached => cached || caches.match('/vyabaram/index.html')))
  );
});
