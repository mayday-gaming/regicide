// Service worker: makes Regicide playable offline.
// Same-origin files: network first (always the latest version when online),
// falling back to the cache when offline. Everything is precached on install.
const CACHE = 'regicide-v2';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'css/style.css', 'css/fonts.css',
  'js/main.js', 'js/core/events.js', 'js/core/cards.js', 'js/core/rules.js', 'js/core/powers.js', 'js/core/game.js', 'js/core/forecast.js', 'js/core/advisor.js', 'js/core/stats.js',
  'js/ui/sequencer.js', 'js/ui/director.js', 'js/ui/view.js', 'js/ui/fx.js', 'js/ui/art.js', 'js/ui/audio.js', 'js/ui/coach.js', 'js/ui/haptics.js',
  'fonts/unifrakturcook-latin-700-normal.woff2', 'fonts/pirata-one-latin-400-normal.woff2', 'fonts/medievalsharp-latin-400-normal.woff2',
  'fonts/im-fell-english-latin-400-normal.woff2', 'fonts/im-fell-english-latin-400-italic.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(request)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(request, copy)); }
        return res;
      })
      .catch(() => caches.match(request, { ignoreSearch: true })
        .then(hit => hit ?? (request.mode === 'navigate' ? caches.match('index.html') : Response.error()))),
  );
});
