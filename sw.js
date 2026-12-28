const SELLO = '20261228130046'; // publicar.sh cambia esta línea en cada publicación: Safari solo instala el service worker nuevo si cambia ESTE archivo
// Cada versión precarga sus archivos en su propia caché, así la app abre al momento y sin cobertura.
// Lo pesado (detector de cuerpo y de objetos) va en otra caché que dura entre versiones: se baja una vez, en segundo plano.
importScripts('version.js', 'archivos.js');
const CV = 'posa-' + BUILD, CP = 'posa-pesados-1';
self.addEventListener('install', e => { e.waitUntil(caches.open(CV).then(c => c.addAll(ARCHIVOS.map(f => new Request(f, { cache: 'no-store' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('posa-') && x !== CV && x !== CP).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'pesados') e.waitUntil(caches.open(CP).then(async c => { for (const f of PESADOS) if (!await c.match(f)) await c.add(f).catch(() => {}); })); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('version.txt')) return;
  const pesado = PESADOS.some(f => u.pathname.endsWith('/' + f)), caja = pesado ? CP : CV;
  e.respondWith(caches.open(caja).then(async c => {
    const g = await c.match(r.mode === 'navigate' ? 'index.html' : r, { ignoreSearch: true }); if (g) return g;
    const n = await fetch(r); if (n.ok && r.mode !== 'navigate') c.put(r, n.clone()).catch(() => {}); return n;
  }));
});
