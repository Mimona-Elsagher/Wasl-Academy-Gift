importScripts('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js');

/* ------------------------------------------------------------------
   Wasl app caching, inside OneSignal's own worker so there is only ever
   one service worker in this scope and push keeps working.

   The document and the app's own files are network-first: the phone asks
   the server every time and only falls back to the saved copy when the
   network fails. Every build uses a new cache name and every older cache
   is deleted on activate, so an installed Home Screen app cannot get
   stuck on an old page.
------------------------------------------------------------------ */
var WASL_CACHE = 'wasl-2026-12-17.2';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.filter(function (k) { return k !== WASL_CACHE; })
                          .map(function (k) { return caches.delete(k); }));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  var accept = req.headers.get('accept') || '';
  var isDocument = req.mode === 'navigate' || accept.indexOf('text/html') !== -1;
  var isAppFile = /\.(js|css|html|json)$/i.test(url.pathname);
  if (!isDocument && !isAppFile) return;

  event.respondWith((async function () {
    try {
      var fresh = await fetch(req, { cache: 'no-store' });
      if (fresh && fresh.ok) {
        var copy = fresh.clone();
        var cache = await caches.open(WASL_CACHE);
        cache.put(req, copy);
      }
      return fresh;
    } catch (err) {
      var saved = await caches.match(req);
      if (saved) return saved;
      throw err;
    }
  })());
});
