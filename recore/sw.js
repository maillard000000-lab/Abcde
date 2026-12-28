/* 통통 서비스 워커: 앱 설치, 화면 빠른 열기, 오프라인 시 마지막 화면 보여 주기.
   Supabase 같은 다른 주소로 가는 요청은 건드리지 않습니다. */
const CACHE = 'recore-v3';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('/sw.js')) return; // 버전 확인은 항상 서버로
  if (req.mode === 'navigate') {
    // 화면은 항상 새 판을 먼저 받고, 인터넷이 끊겼을 때만 저장해 둔 판을 씁니다.
    e.respondWith(
      fetch(req, { cache: 'no-cache' }).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); return res; })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }
  // 파일명에 버전이 붙은 assets 파일은 한 번 받으면 다시 쓰기
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && url.pathname.includes('/assets/')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })),
  );
});

// 9단계(복습 알림)에서 서버가 보내는 푸시를 받아 표시합니다.
self.addEventListener('push', (e) => {
  let d = { title: '통통 — 오늘의 개념 복습', body: '오늘 복습할 통합사회와 통합과학 개념이 준비되어 있습니다.' };
  try { d = { ...d, ...e.data.json() }; } catch { /* 기본 문구 사용 */ }
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: './#review' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((ws) => {
    const w = ws.find((x) => x.url.includes(self.registration.scope));
    return w ? w.focus() : self.clients.openWindow('./');
  }));
});
