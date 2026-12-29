/* 圏外でもサイトを開けるようにする係（Service Worker）。生徒用の画面だけを受けもつ。
   画面：まず通信で新しいものを取り、だめか遅いとき（1.5秒）は端末に残した前回の画面を出す。
   文字（Googleフォント）：一度取ったら端末のものを使う。
   データのやりとり（Apps Script）と講師用サイト（doctor/）には関わらない。 */
var CACHE = 'ysa-1';
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.add(new Request('./', { cache: 'reload' })); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('ysa-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, u = new URL(req.url), home = new URL('./', self.location).pathname;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate' && u.origin === self.location.origin && (u.pathname === home || u.pathname === home + 'index.html')) {
    var load = function () {
      var net = fetch(req).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var copy = r.clone();
        return caches.open(CACHE).then(function (c) { return c.put('./', copy); }).catch(function () { }).then(function () { return r; });
      });
      var slow = new Promise(function (res) { setTimeout(res, 1500); });
      return Promise.race([net, slow]).catch(function () { }).then(function (r) {
        return r || caches.match('./').then(function (c) { return c || net; });
      });
    };
    // 「電波を使わない」モード（画面の setNet が __off の印を置く）なら、通信せずに端末の画面を出す
    e.respondWith(caches.match('./__off').then(function (off) { return off && caches.match('./'); }).then(function (r) { return r || load(); }));
  } else if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (r) {
        if (r.ok || r.type === 'opaque') { var copy = r.clone(); e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(req, copy); }).catch(function () { })); }
        return r;
      });
    }));
  }
});
