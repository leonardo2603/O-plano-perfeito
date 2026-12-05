/* O plano perfeito — service worker
   Faz o app abrir offline depois da primeira visita.
   - index.html, manifest, ícones e info.json ficam no cache.
   - info.json (notícias da aba Info) é buscado na rede primeiro,
     para a notícia nova aparecer logo; se estiver sem internet,
     usa a cópia guardada no cache.
   - Mude o nome do CACHE (v2, v3...) sempre que trocar este arquivo,
     para os celulares apagarem o cache antigo. */
var CACHE = 'o-plano-perfeito-v2';
var CORE = ['./', './index.html', './manifest.json', './info.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(CORE.map(function (url) {
        return cache.add(url).catch(function () { /* segue mesmo se um item falhar */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE) return caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;

  // Notícias: rede primeiro, cache como reserva.
  if (event.request.url.indexOf('info.json') !== -1) {
    event.respondWith(
      fetch(event.request).then(function (response) {
        if (response && response.status === 200) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
        }
        return response;
      }).catch(function () { return caches.match(event.request); })
    );
    return;
  }

  // Navegação: rede primeiro, cache como reserva (abre offline).
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) { cache.put('./index.html', copy); });
        return response;
      }).catch(function () {
        return caches.match('./index.html', { ignoreSearch: true });
      })
    );
    return;
  }

  // Arquivos do app: usa o cache e atualiza em segundo plano.
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(event.request).then(function (response) {
        if (response && response.status === 200) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
        }
        return response;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});
