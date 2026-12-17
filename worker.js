const root = self.registration.scope;
const prefix = 'adritz:' + root;
const shell = prefix + 'shell';
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(shell);
  await cache.addAll(['./','app.webmanifest','icon192.png','icon512.png']
    .map(name => new Request(root + (name === './' ? '' : name), {cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const url = event.request.url;
  if (!url.startsWith(root)) return;
  const path = url.slice(root.length);
  const match = /^r\/([a-f0-9]+)\//.exec(path);
  if (match) {
    event.respondWith(caches.match(event.request,{cacheName:prefix+match[1]})
      .then(hit => hit || fetch(event.request)));
  } else if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(shell);
      try {
        const response = await fetch(root,{cache:'no-store',signal:AbortSignal.timeout(4500)});
        if (response.ok) {
          await cache.put(root,response.clone());
          return response;
        }
      } catch {}
      return cache.match(root);
    })());
  } else if (/^(app.webmanifest|icon\d+.png)$/.test(path)) {
    event.respondWith(caches.match(url,{cacheName:shell}).then(hit=>hit || fetch(event.request)));
  }
});
self.addEventListener('message', event => {
  if (event.data !== 'cleanup') return;
  event.waitUntil((async()=>{
    const windows = await self.clients.matchAll({includeUncontrolled:true});
    if (windows.some(w => w.url.startsWith(root) && w.id !== event.source.id)) return;
    const state = await caches.open(shell);
    const current = await state.match(root+'active');
    if (!current) return;
    const keep = prefix+(await current.json()).version;
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== keep && name !== shell) await caches.delete(name);
    }
  })());
});
