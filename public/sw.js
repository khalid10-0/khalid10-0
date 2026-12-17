// Service worker: app shell works offline; audio/images are cached after first use; video is never intercepted.
const SHELL = 'g2-shell-v2';
const MEDIA = 'g2-media-v2';
const SHELL_FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'data/index.json', 'data/theme.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => ![SHELL, MEDIA].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

function slice(req, res, buf) {
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
  const start = m && m[1] ? +m[1] : 0;
  const end = m && m[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg',
    'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': String(end - start + 1) } });
}

async function media(req) {
  const cache = await caches.open(MEDIA);
  const key = new Request(req.url);
  let res = await cache.match(key);
  if (!res) {
    res = await fetch(key); // full file, no Range header
    if (res.ok && res.status === 200) await cache.put(key, res.clone());
  }
  if (req.headers.has('range') && res.ok) return slice(req, res, await res.clone().arrayBuffer());
  return res;
}

async function shell(req) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('index.html'));
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (/\/video\//.test(url.pathname)) return;                       // let the network handle video ranges
  if (/\/media\//.test(url.pathname)) return void e.respondWith(media(req));
  e.respondWith(shell(req));
});
