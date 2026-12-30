/* ثَبات - Thabat service worker */
const CACHE = 'thabat-v24';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon.svg',
  './icons/logo-emblem.png',
  './icons/logo-full.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png'
];
const AUDIO = ['audio/rifaat.mp3', 'audio/mustafa.mp3', 'audio/abdelbaset.mp3', 'audio/minshawi.mp3', 'audio/dosari.mp3', 'audio/mishary.mp3', 'audio/misaharati.mp3'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (/(everyayah\.com|mp3quran\.net)$/.test(new URL(e.request.url).hostname)) return; /* streamed recitations: let the browser handle ranges */
  if (/\/(content|version)\.json$/.test(new URL(e.request.url).pathname)) return;
  if (/\/mq\//.test(new URL(e.request.url).pathname)) return; /* mushaf page images: cached by the page itself */
  const url = new URL(e.request.url);

  // Prayer times API: network first, cache fallback
  if (url.hostname === 'api.aladhan.com') {
    e.respondWith(
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      }).catch(() => caches.match(e.request))
    );
    return;
  }

  // Adhan audio: cache first (downloaded once, works offline)
  if (AUDIO.some(a => url.pathname.endsWith(a))) {
    e.respondWith(
      caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      }))
    );
    return;
  }

  // Pages: network first so a new deploy shows up right away, cache when offline
  if (e.request.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/app/')) {
    e.respondWith(fetch(e.request, {cache:'no-store'}).then(res => {
      if (res.status === 200) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
      return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }

  // App shell: cache first, network fallback
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (e.request.method === 'GET' && res.status === 200 && (url.origin === location.origin || url.hostname.endsWith('gstatic.com') || url.hostname.endsWith('googleapis.com'))) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(() => {
      if (e.request.mode === 'navigate') return caches.match('./index.html');
    }))
  );
});
