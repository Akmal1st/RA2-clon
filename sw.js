// Oflayn kesh: o'yin fayllarini birinchi ochilishda saqlab qo'yadi.
// So'rovlar "avval tarmoq" tartibida: internet bo'lsa har doim yangi fayl olinadi, kesh faqat oflayn uchun.
// VERSION ni faqat FILES ro'yxati o'zgarganda (fayl qo'shilsa yoki o'chirilsa) oshiring: eski kesh tozalanadi.
const VERSION = 'tb-v6';
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  './js/config.js', './js/util.js', './js/storage.js', './js/audio.js', './js/map.js', './js/maps.js', './js/path.js',
  './js/entities.js', './js/ai.js', './js/campaign.js', './js/assetsfx.js', './js/pixel.js', './js/voxel.js', './js/vxmodels.js', './js/vxbuild.js', './js/render.js',
  './js/game.js', './js/ui.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable.png', './icons/apple-touch-icon.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Avval tarmoq (yangi versiya tezroq yetib keladi), tarmoq bo'lmasa kesh
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
