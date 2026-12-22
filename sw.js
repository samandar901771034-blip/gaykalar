// Fayllar o'zgarsa, shu versiyani oshiring.
const V = 'gaykalar-7';
const FILES = ['./', 'index.html', 'game.js', 'scene.js', 'sound.js', 'solver.js', 'levels.js', 'letters.js', 'lib/nunito.woff2', 'lib/three.module.min.js', 'lib/three.core.min.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
