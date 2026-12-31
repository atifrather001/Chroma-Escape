// Offline play: always prefer the network, fall back to the last copy seen.
const CACHE = 'chroma-escape-5.1';
const FILES = ['./', 'style.css?v=5.1', 'src/main.js?v=5.1', 'src/engine.js', 'src/solver.js', 'src/render.js', 'src/levels.js', 'src/info.js', 'src/save.js', 'src/audio.js', 'src/confetti.js', 'src/version.js', 'icon.svg', 'assets/company-logo.png', 'assets/icon-192.png', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('chroma-escape-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(q => q.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
