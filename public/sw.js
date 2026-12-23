// Service Worker: يخزّن هيكل التطبيق فقط للتحميل السريع. لا يُخزَّن أي طلب API أو ملفات المستخدمين.
const CACHE = 'love-space-v1';
const SHELL = ['./', 'css/base.css', 'css/components.css', 'css/layout.css', 'css/games.css', 'js/main.js', 'assets/icons.svg', 'assets/favicon.svg'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api') || u.pathname.startsWith('/files') || u.pathname.startsWith('socket.io')) return;
  // الشبكة أولًا ثم الكاش عند انقطاع الإنترنت
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then((m) => m || caches.match('./'))));
});
