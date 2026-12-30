// Service worker RestoCMD
// - Pages : réseau d'abord (données toujours fraîches), copie de secours si coupure.
// - Fichiers statiques Next (/_next/static) : cache d'abord (ils sont versionnés).
// - API et Supabase : jamais mis en cache.
const CACHE = 'restocmd-v5'
const PAGES = ['/', '/equipe', '/accueil', '/cuisine', '/patron', '/historique', '/commander']

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PAGES)).catch(() => {}))
  self.skipWaiting()
})

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))))
  self.clients.claim()
})

self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  if (url.pathname.startsWith('/_next/static/') || /\.(png|jpg|webp|svg|ico|woff2?)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)) }
        return res
      })),
    )
    return
  }

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy))
        return res
      }).catch(() => caches.match(url.pathname).then(hit => hit || caches.match('/'))),
    )
  }
})

// Toucher une notification (liste des courses) ouvre l'espace patron
self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => {
    const f = l.find(c => new URL(c.url).pathname === '/patron')
    return f ? f.focus() : self.clients.openWindow('/patron')
  }))
})
