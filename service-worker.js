/* Caches only the public static shell. Never caches API responses, admin files or applicant data. Bump VERSION after editing files. */
const VERSION = 'gdta-v3';
const SHELL = ['index.html', 'registration.html', 'status.html', 'offline.html', 'manifest.json', 'css/main.css', 'css/registration.css', 'js/config.js', 'js/api.js', 'js/theme.js', 'js/intro.js', 'js/app.js', 'js/validation.js', 'js/upload.js', 'js/camera.js', 'js/receipt.js', 'js/registration.js', 'js/status.js', 'js/vendor/qrcode.js', 'assets/logo.png', 'assets/wallpaper.jpg', 'assets/wallpaper-mobile.jpg', 'assets/icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || /admin/.test(url.pathname)) return;
  // Network first, so updates appear immediately; cache is the offline fallback. Query strings are never stored.
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok && !url.search) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('offline.html') : Response.error())));
});
