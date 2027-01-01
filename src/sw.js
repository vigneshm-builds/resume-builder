// Vite supplies the exact list for this build. Never cache arbitrary URLs or user data.
const entries = self.__WB_MANIFEST.filter(file => file.bytes !== undefined);
const scope = self.registration.scope;
const urlOf = path => new URL(path, scope).href;
const files = new Map(entries.map(file => [urlOf(file.url), file]));
const prefix = 'resume-assets:' + scope;
const cacheName = prefix + ':' + files.get(urlOf('index.html')).revision;
const pending = new Map();
const keyOf = file => urlOf(file.url) + (file.revision ? '?v=' + file.revision : '');

async function read(file, required, visited = false) {
  const key = keyOf(file);
  const cache = await caches.open(cacheName);
  const hit = await cache.match(key, { ignoreVary: true });
  if (hit) return hit;
  if (pending.has(key)) return (await pending.get(key)).clone();
  const work = (async () => {
    // Reuse an early first-visit response from the browser cache. Hashed chunks
    // are immutable. Other files are revalidated when the build changes.
    const reuse = visited || !file.revision || /^assets\//.test(file.url);
    const response = await fetch(urlOf(file.url), { cache: reuse ? 'force-cache' : 'no-cache' });
    if (!response.ok || (response.headers.get('Content-Type')?.includes('text/html') && !file.url.endsWith('.html')))
      throw Error('Unavailable: ' + file.url);
    await cache.put(key, response.clone()).catch(error => { if (required) throw error; });
    return response;
  })();
  pending.set(key, work);
  try { return (await work).clone(); }
  finally { pending.delete(key); }
}

async function save(list, port, visited = false) {
  let next = 0, done = 0;
  async function batch() {
    while (next < list.length) {
      await read(list[next++], true, visited);
      port?.postMessage({ done: ++done, total: list.length });
    }
  }
  await Promise.all(Array.from({ length: 4 }, batch));
}

self.addEventListener('install', event => {
  event.waitUntil(save(entries.filter(file => file.shell)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Keep the last build while older editor tabs can still ask for its chunks.
    const old = (await caches.keys()).filter(key => key.startsWith(prefix + ':') && key !== cacheName);
    await Promise.all(old.slice(0, -1).map(key => caches.delete(key)));
    // 716e156 kept 10 MB in Workbox caches. One update later no open tab still needs them.
    if (old.length) await Promise.all(['workbox-precache-v2-' + scope, 'portfolio-imports'].map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = request.url.split('#')[0];
  const file = files.get(url === scope ? urlOf('index.html') : url);
  if (file && /^rings(?:-540|-768)?\.webp$/.test(file.url)) {
    // A phone running the rings scene does not need a still until it switches to the picture.
    event.respondWith(read(file, false).catch(async () => {
      const cache = await caches.open(cacheName);
      for (const path of ['rings-540.webp', 'rings-768.webp', 'rings.webp']) {
        const saved = files.get(urlOf(path)), picture = saved && await cache.match(keyOf(saved));
        if (picture) return picture;
      }
      return read(files.get(urlOf('icon.svg')), false);
    }));
  } else if (file && !/^(?:assets\/rings-|pages\/(?:answer-|complete))/.test(file.url)) {
    event.respondWith(read(file, false).catch(() => fetch(request)));
  } else if (file) {
    // Animation is optional. Only download it into storage on explicit request.
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(keyOf(file))) || fetch(request)));
  } else if (request.url.startsWith(urlOf('assets/'))) {
    // A tab running 716e156 may still use its Workbox cache after the update.
    event.respondWith(caches.match(request, { ignoreVary: true, ignoreSearch: true }).then(hit => hit || fetch(request)));
  }
});

self.addEventListener('message', event => {
  const { type, urls } = event.data || {};
  if (type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
  if (type === 'VISITED') {
    const visited = [...new Set(urls)].map(url => files.get(url)).filter(file => file && !file.shell && !/^(?:assets\/rings-|pages\/(?:answer-|complete))/.test(file.url));
    event.waitUntil(save(visited, null, true).catch(() => {}));
  }
  if (type === 'SIZE') event.ports[0].postMessage(entries.reduce((n, f) => n + (f.bytes || 0), 0));
  if (type === 'SAVE_ALL') {
    const port = event.ports[0];
    event.waitUntil(save(entries, port).then(() => port.postMessage({ saved: true }), () => port.postMessage({ failed: true })));
  }
});
