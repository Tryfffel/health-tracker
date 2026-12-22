// Service worker för Hälsodagbok.
// Egna filer (index.html, *.js, oura-data.json): ALLTID nätverket först, utan HTTP-cache.
// Cachen används bara som reserv när nätet saknas. CDN-filer (React, Tailwind): cache först.
//
// Viktigt (2026-11-14): hämta med URL-strängen, inte med request-objektet. Safari kastar fel
// på fetch(navigeringsrequest, {cache:...}), och då föll den gamla versionen tillbaka på en
// gammal cachad index.html för alltid. Bumpa CACHE vid varje ändring här.
const CACHE = 'halsa-v11';
self.addEventListener('install', function(e){ self.skipWaiting(); });
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys()
    .then(function(ks){ return Promise.all(ks.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); })); })
    .then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  // Sidan själv (navigering) går alltid direkt till nätet utan service workern (2026-12-07).
  // Safari visade en tom sida när workern svarade på navigeringen. Utan workern kan det aldrig hända.
  if (req.mode === 'navigate') return;
  if (url.origin === location.origin) {
    e.respondWith(
      fetch(url.href, { cache: 'no-store', credentials: 'same-origin' }).then(function(r){
        if (r && r.ok) { var cp = r.clone(); caches.open(CACHE).then(function(c){ c.put(url.href, cp); }); return r; }
        // Serverfel (t.ex. mitt i en publicering): ta den sparade filen om den finns.
        return caches.match(url.href, { ignoreSearch: true }).then(function(c){ return c || r; });
      }).catch(function(){
        return caches.match(url.href, { ignoreSearch: true }).then(function(c){ return c || fetch(req); });
      })
    );
    return;
  }
  // CDN: cache först (versionerade filer)
  e.respondWith(caches.match(req).then(function(c){
    return c || fetch(req).then(function(r){ if (r && (r.ok || r.type === 'opaque')) { var cp = r.clone(); caches.open(CACHE).then(function(ca){ ca.put(req, cp); }); } return r; });
  }));
});
