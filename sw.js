const BUILD = 'source-preview-2';
const CLOUD_BUNDLE = false;
const SOURCE_PREVIEW = BUILD === 'source-preview-2';
const scope = new URL(self.registration.scope);
const prefix = 'dd-together-shell:' + scope.pathname + ':';
const cacheName = prefix + BUILD;
const shell = [
  'index.html', 'style.css', 'cloud.js', 'app.js', 'appearance.js', 'together.js',
  'emblems.js', 'config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'icon-180.png', 'logo.svg', 'shield.svg',
];
if (CLOUD_BUNDLE) shell.push('supabase.js');

function versioned(file) {
  const url = new URL(file, scope);
  url.searchParams.set('dd-build', BUILD);
  return url.href;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(shell.map(file => new Request(versioned(file), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(
      key => (key.startsWith(prefix) && key !== cacheName) || key === 'dd-together-v15-icons-release',
    ).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const relative = url.pathname.slice(scope.pathname.length);
  const file = request.mode === 'navigate' && relative === '' ? 'index.html' : relative;
  if (!shell.includes(file)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (SOURCE_PREVIEW) {
      try {
        return await fetch(request, { cache: 'no-cache' });
      } catch {
        const saved = await cache.match(versioned(file));
        if (saved) return saved;
      }
    }
    return await cache.match(versioned(file)) || fetch(versioned(file), { cache: 'reload' });
  })());
});
