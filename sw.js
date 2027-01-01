/* 종열 미니앱 허브 Service Worker — 버전을 올리면 이전 캐시는 자동 삭제됩니다. */
const SW_VERSION = 'pwa-hub-v1.9.12-20270102';
const CACHE_PREFIX = 'pwa-hub-';
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.ico",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
  "./icons/apple-touch-icon-180.png",
  "./apps/recipe-180.html",
  "./apps/recipe-180-normal.html",
  "./apps/kitchen-2d.html",
  "./apps/kitchen-2d-normal.html",
  "./apps/galaga-3d.html",
  "./apps/1942-3d.html",
  "./apps/arkanoid-3d.html",
  "./apps/animal-ladder.html",
  "./apps/sunset-drive-86.html",
  "./apps/gostop.html",
  "./apps/seven-poker.html",
  "./apps/era-resonance.html",
  "./apps/anipang.html",
  "./apps/pushpush.html",
  "./apps/arkanoid.html",
  "./apps/tetris.html",
  "./apps/galaga.html",
  "./apps/1942.html",
  "./apps/music-studio/index.html",
  "./apps/ai-era-sim.html",
  "./apps/life-crossroads.html",
  "./apps/tilt-gp.html"
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SW_VERSION)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== SW_VERSION).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // AI 음악 스튜디오 MP3(songs/*.mp3)는 프리캐시·런타임 캐시 없이 네트워크로 바로 처리(대용량·Range 요청 대응)
  if (url.pathname.indexOf('/apps/music-studio/songs/') >= 0 || /\.mp3$/i.test(url.pathname)) return;

  // 페이지 이동(HTML)은 네트워크 우선 → 실패 시 캐시 폴백 (온라인이면 항상 최신, 오프라인도 열림)
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          const cache = await caches.open(SW_VERSION);
          cache.put(req, fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch (err) {
        const cache = await caches.open(SW_VERSION);
        const hit = (await cache.match(req, { ignoreSearch: true }))
          || (await cache.match(new URL('./index.html', self.registration.scope).href));
        if (hit) return hit;
        throw err;
      }
    })());
    return;
  }

  // 그 외 정적 자원(아이콘·매니페스트 등)은 캐시 우선 → 없으면 네트워크
  event.respondWith((async () => {
    const cache = await caches.open(SW_VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
      return fresh;
    } catch (err) {
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    }
  })());
});
