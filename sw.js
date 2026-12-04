// Service worker: дозволяє встановити сайт як застосунок і відкривати його без інтернету.
// Стратегія "спершу мережа": завжди свіжа версія, а без мережі — збережена копія.
const CACHE = 'mh-v25';
const SHELL = [
  './', 'index.html', 'css/style.css', 'manifest.webmanifest',
  'js/app.js', 'js/i18n.js', 'js/money.js', 'js/store.js', 'js/charts.js', 'js/animals.js', 'js/peak.js', 'js/help.js', 'js/firebase-config.js',
  'img/icons/icon-192.png',
  'img/dragons/ann.png', 'img/dragons/bret.png', 'img/dragons/danny.png', 'img/dragons/erek.png',
  'img/dragons/jim.png', 'img/dragons/lina.png', 'img/dragons/tom.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Курси НБУ, Firebase та Google не кешуємо тут — у них свої механізми
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
