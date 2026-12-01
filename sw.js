// Service worker d’Atelier Gospel (généré par tools/build.py).
// Tout est mis en cache à l’installation : l’app marche ensuite sans connexion.
// Une nouvelle version attend que l’utilisateur touche « Mettre à jour ».
const CACHE = 'atelier-gospel-1.2.0-8108a34383';
const FILES = [
 "index.html",
 "manifest.webmanifest",
 "css/app.css",
 "js/app.js",
 "js/audio.js",
 "js/chants.js",
 "js/data.js",
 "js/engine.js",
 "js/keyboard.js",
 "js/player.js",
 "js/quiz.js",
 "js/score.js",
 "js/seance.js",
 "js/song.js",
 "js/store.js",
 "js/theory.js",
 "js/tools.js",
 "js/ui.js",
 "js/views.js",
 "data/content.js",
 "vendor/abcjs-basic-min.js",
 "fonts/bricolage.woff",
 "fonts/figtree.woff",
 "icons/apple-touch-icon.png",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/icon-maskable-512.png",
 "audio/salamander/A0.mp3",
 "audio/salamander/A1.mp3",
 "audio/salamander/A2.mp3",
 "audio/salamander/A3.mp3",
 "audio/salamander/A4.mp3",
 "audio/salamander/A5.mp3",
 "audio/salamander/A6.mp3",
 "audio/salamander/A7.mp3",
 "audio/salamander/C1.mp3",
 "audio/salamander/C2.mp3",
 "audio/salamander/C3.mp3",
 "audio/salamander/C4.mp3",
 "audio/salamander/C5.mp3",
 "audio/salamander/C6.mp3",
 "audio/salamander/C7.mp3",
 "audio/salamander/C8.mp3",
 "audio/salamander/Ds1.mp3",
 "audio/salamander/Ds2.mp3",
 "audio/salamander/Ds3.mp3",
 "audio/salamander/Ds4.mp3",
 "audio/salamander/Ds5.mp3",
 "audio/salamander/Ds6.mp3",
 "audio/salamander/Ds7.mp3",
 "audio/salamander/Fs1.mp3",
 "audio/salamander/Fs2.mp3",
 "audio/salamander/Fs3.mp3",
 "audio/salamander/Fs4.mp3",
 "audio/salamander/Fs5.mp3",
 "audio/salamander/Fs6.mp3",
 "audio/salamander/Fs7.mp3"
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('atelier-gospel-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('index.html', { cacheName: CACHE }).then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true, cacheName: CACHE }).then((r) => r || fetch(req)));
});
