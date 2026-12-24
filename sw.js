// Lari Vi: abre sem internet e mostra os avisos
const CASA = 'larivi-2', MEUS = ['./', 'index.html', 'nuvem.js', 'config.js', 'manifest.json', 'icone-192.png'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CASA).then((c) => c.addAll(MEUS))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k !== CASA).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), meu = u.origin === location.origin, lib = u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/');
  if (e.request.method !== 'GET' || !(meu || lib)) return;
  e.respondWith((async () => {
    const c = await caches.open(CASA); if (lib) { const g = await c.match(e.request); if (g) return g; }
    try { const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; } catch (x) { return (await c.match(e.request, { ignoreSearch: true })) || Response.error(); }
  })());
});
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json().data || {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.titulo || 'Lari Vi', { body: d.texto || '', icon: 'icone-192.png', badge: 'selo.png', lang: 'pt-BR', tag: d.tag, vibrate: [200, 100, 200] }));
});
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => (l[0] ? l[0].focus() : self.clients.openWindow('./')))); });
