// Opens without signal. Always tries the network first, so nobody is stuck on an old version.
const CACHE = 'mvm-10', SHELL = ['./', 'app.css', 'js/app.js', 'js/engine.js', 'js/demo.js', 'js/i18n.js', 'js/stage.js', 'js/figures.js', 'fonts/archivo-wide.woff2', 'fonts/archivo-latin.woff2', 'icon.svg', 'privacy.html'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return; // workouts are never cached here
  e.respondWith(
    Promise.race([fetch(e.request), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))])
      .then((r) => { if (r.ok && !u.search) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; })
      .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) ?? fetch(e.request)),
  );
});
