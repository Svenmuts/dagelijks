// Service worker: maakt de app offline bruikbaar. Verhoog VERSION bij elke update.
const VERSION = 'dagelijks-v42';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/glass.css', 'css/ux.css', 'css/dark.css',
  'js/app.js', 'js/store.js', 'js/ui.js', 'js/sheets.js', 'js/focus.js', 'js/notify.js', 'js/ux.js', 'js/extras.js', 'js/sound.js', 'js/more.js', 'js/sport.js', 'js/polish.js', 'js/steps.js',
  'js/views/today.js', 'js/views/agenda.js', 'js/views/goals.js', 'js/views/profile.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const fromCache = req => caches.match(req, { ignoreSearch: true })
  .then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
// eerst netwerk (zodat updates direct binnenkomen), anders uit de cache.
// Een foutpagina (bijv. 404 als de site even offline is) telt als "geen netwerk" en komt nooit in de cache.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => {
      if (!r.ok) return fromCache(e.request).then(c => c || r);
      const copy = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => fromCache(e.request).then(r => r || Response.error()))
  );
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs[0] ? cs[0].focus() : self.clients.openWindow('./')));
});
