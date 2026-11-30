// Service worker: maakt de app offline bruikbaar. Verhoog VERSION bij elke update.
const VERSION = 'dagelijks-v25';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/glass.css', 'css/ux.css', 'css/dark.css',
  'js/app.js', 'js/store.js', 'js/ui.js', 'js/sheets.js', 'js/focus.js', 'js/notify.js', 'js/ux.js', 'js/extras.js', 'js/sound.js', 'js/city3d.js',
  'js/views/today.js', 'js/views/agenda.js', 'js/views/goals.js', 'js/views/city.js', 'js/views/profile.js',
  'vendor/three.module.js', 'vendor/OrbitControls.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// eerst netwerk (zodat updates direct binnenkomen), anders uit de cache
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => {
      const copy = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs[0] ? cs[0].focus() : self.clients.openWindow('./')));
});
