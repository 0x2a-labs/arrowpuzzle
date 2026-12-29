// Keeps a copy of the whole game on the phone so it opens without internet.
// Change VERSION whenever any file changes, otherwise phones keep the old copy.
// js/main.js has the same number, to show in Settings.
const VERSION = '11';
const PREFIX = 'gentle-arrows-';
const CACHE = PREFIX + VERSION;
const FILES = [
  './',
  'style.css',
  'js/main.js',
  'js/board.js',
  'arrows.wasm',
  'js/animals.js',
  'js/cloud.js',
  'js/audio.js',
  'js/extras.js',
  'js/flowers.js',
  'js/messages.js',
  'js/words.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  // Other sites on the same github.io address share this storage, so only
  // remove copies that belong to this game.
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (location.hostname === 'localhost') {
    // While working on the game, always show the latest files.
    event.respondWith(fetch(request.url, { cache: 'no-cache' }).catch(() => caches.match(request, { ignoreSearch: true })));
    return;
  }
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const key = request.mode === 'navigate' ? './' : request;
      return (await cache.match(key, { ignoreSearch: true })) || fetch(request);
    }),
  );
});
