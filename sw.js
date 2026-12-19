// Service Worker: App offline verfügbar halten. Eigene Dateien: erst Netz (immer aktuell), sonst Cache.
// Daten aus Supabase werden nie gecacht.
const CACHE = 'bernd-v25';
const SHELL = ['./', './index.html', './css/app.css', './js/app.js', './js/data.js', './js/bernd.js', './js/mehr.js', './js/mehr2.js', './js/planer.js', './js/toc-sh.js', './js/kontakte.js', './js/karte-de.js', './config.js',
  './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './vendor/ui.js', './vendor/supabase.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.hostname.endsWith('supabase.co') || url.hostname.includes('open-meteo')) return;
  if (url.origin === location.origin) {
    e.respondWith(fetch(e.request, { cache: 'reload' }).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put(e.request, r.clone())); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(h => h || caches.match('./index.html'))));
  } else if (url.hostname.includes('fonts.g')) {
    e.respondWith(caches.match(e.request).then(h => h || fetch(e.request).then(r => { caches.open(CACHE).then(c => c.put(e.request, r.clone())); return r; })));
  }
});

// Push-Benachrichtigungen von Bernd
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (_) { d = { title: 'Bernd', body: e.data?.text() || '' }; }
  // Alarme bleiben stehen, bis man sie antippt (requireInteraction; auf dem iPhone über den Bannerstil „Dauerhaft“)
  const opt = { body: d.body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: d.url || './#/home', quittung: d.quittung || null } };
  if (d.timer) Object.assign(opt, { tag: d.tag || 'bernd-timer', renotify: true, silent: false, vibrate: [200, 100, 200] }); // ersetzt die Timer-Mitteilung
  if (d.alarm) Object.assign(opt, { requireInteraction: true, tag: d.tag || d.quittung, renotify: true, silent: false, vibrate: [400, 150, 400, 150, 400] });
  e.waitUntil(self.registration.showNotification(d.title || 'Bernd', opt));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = new URL(e.notification.data?.url || './#/home', self.registration.scope);
  if (e.notification.data?.quittung) u.searchParams.set('ok', e.notification.data.quittung); // Alarm gilt als gesehen
  const url = u.href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); } }
    return clients.openWindow(url);
  }));
});
