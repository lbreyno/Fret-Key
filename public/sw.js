/*
 * Fret & Key — ES5-compatible Offline Service Worker (iOS 12.5.8 / Safari 12 safe)
 * Uses network-first for app updates when online, and cache fallback when offline.
 * No const/let/arrow/async syntax so Safari 12 always parses and installs cleanly.
 */
var CACHE_NAME = 'fret-and-key-v2';
var PRECACHE_ASSETS = /*__PRECACHE_ASSETS__*/[
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './apple-touch-icon-120x120.png',
  './apple-touch-icon-152x152.png',
  './apple-touch-icon-167x167.png',
  './apple-touch-icon.png',
  './favicon-16x16.png',
  './favicon-32x32.png',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './pwa-maskable-512x512.png'
]/*__END_PRECACHE_ASSETS__*/;

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_ASSETS).catch(function () {
        return Promise.all(
          PRECACHE_ASSETS.map(function (url) {
            return cache.add(url).catch(function () {
              return null;
            });
          })
        );
      });
    })
  );
  if (self.skipWaiting) {
    self.skipWaiting();
  }
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(
        names.map(function (name) {
          if (name !== CACHE_NAME) {
            return caches.delete(name);
          }
          return null;
        })
      );
    }).then(function () {
      if (self.clients && self.clients.claim) {
        return self.clients.claim();
      }
      return null;
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (!req || req.method !== 'GET') return;

  var url = req.url || '';
  if (url.indexOf('http://') !== 0 && url.indexOf('https://') !== 0) return;
  if (self.location && url.indexOf(self.location.origin) !== 0) return;

  // Network-first so updates always show immediately when online,
  // with full offline fallback to Cache Storage on iOS 12.5.8.
  event.respondWith(
    fetch(req)
      .then(function (response) {
        if (response && response.status === 200 && response.type === 'basic') {
          var clone = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, clone);
          });
        }
        return response;
      })
      .catch(function () {
        return caches.match(req).then(function (cached) {
          if (cached) return cached;
          if (
            req.mode === 'navigate' ||
            (req.headers && req.headers.get('accept') && req.headers.get('accept').indexOf('text/html') !== -1)
          ) {
            return caches.match('./index.html');
          }
          return null;
        });
      })
  );
});
