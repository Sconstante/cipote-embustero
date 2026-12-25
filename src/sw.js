// Plantilla: vite.config.ts reemplaza la versión y la lista de archivos al compilar.
const PREFIJO = 'cipote-embustero-'
const CACHE = PREFIJO + '__VERSION__'
const ARCHIVOS = __ARCHIVOS__

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(ARCHIVOS.map((ruta) => new Request(ruta, { cache: 'reload' }))),
    ),
  )
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((claves) =>
      Promise.all(
        claves.filter((c) => c.startsWith(PREFIJO) && c !== CACHE).map((c) => caches.delete(c)),
      ),
    ),
  )
})

self.addEventListener('fetch', (evento) => {
  if (evento.request.method !== 'GET') return
  const pedido = evento.request.mode === 'navigate' ? './' : evento.request
  // ignoreVary: muchos servidores responden "Vary: Origin" y sin esto lo guardado no se encuentra.
  evento.respondWith(
    caches.open(CACHE).then(async (cache) =>
      (await cache.match(pedido, { ignoreVary: true })) ?? fetch(evento.request),
    ),
  )
})
