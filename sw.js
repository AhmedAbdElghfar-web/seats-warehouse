// App shell cache so the installed app opens instantly. Data (Supabase RPC, POST) is never cached.
const V = 'nm-v2';
const SHELL = ['./index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/favicon-32.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.hostname.endsWith('supabase.co')) return;
  // The explainer video is large and streamed in ranges: always straight from the network.
  if (url.pathname.endsWith('.mp4') || req.headers.has('range')) return;
  // Pages: network first, so updates arrive on next open; cached copy of that page if offline.
  if (req.mode === 'navigate') {
    const key = /\/video\.html$/.test(url.pathname) ? './video.html' : './index.html';
    e.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(key, c)); } return r; })
      .catch(() => caches.match(key).then(h => h || caches.match('./index.html'))));
    return;
  }
  // Same-origin assets and fonts: cache first.
  if (url.origin === location.origin || url.hostname.endsWith('gstatic.com') || url.hostname.endsWith('googleapis.com')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(V).then(x => x.put(req, c)); }
      return r;
    })));
  }
});
