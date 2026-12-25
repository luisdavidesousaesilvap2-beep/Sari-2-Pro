/* SARI 2 PRO — service worker
   Estratégia: rede primeiro para tudo do próprio site (nunca serve versão
   velha travada); o cache é só reserva para abrir sem internet.
   Chamadas ao Supabase/auth e qualquer outro domínio NUNCA são cacheadas. */
const CACHE = 'sari-2-pro-v26-sem-csv-desfazer-senha8';
const ARQUIVOS = [
  './',
  './index.html',
  './dashboard.html',
  './admin.html',
  './termos.html',
  './privacidade.html',
  './login.css?v=20261222-recuperar-fechada',
  './dashboard.css?v=20261221-sem-tinta',
  './toast.css',
  './confirmar.css',
  './vidro.css?v=20261221-vidro6-letras-fortes',
  './supabase.js',
  './toast.js',
  './confirmar.js',
  './vidro.js?v=20261221-vidro6-letras-fortes',
  './auth.js',
  './dashboard.js?v=20261221-sem-tinta',
  './pwa.js?v=20261221-botoes',
  './manifest.webmanifest',
  './logo%20(1).png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ARQUIVOS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Só o próprio site entra no cache. Supabase, Google, CDN: rede direto.
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((resposta) => {
        if (resposta && resposta.ok) {
          const copia = resposta.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copia)).catch(() => {});
        }
        return resposta;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })
        .then((cacheado) => cacheado || caches.match('./index.html')))
  );
});
