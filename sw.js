/* 우리 노래 플레이어 — 오프라인 캐시 Service Worker (wnp-shell-v41)
 *
 * - 앱 셸(html, manifest, 아이콘, 커버 아트)만 미리 캐시한다.
 * - [v38] 사용자가 오프라인 저장한 MP3(Cache 'wnp-audio-offline-v1')만 가로채서
 *   Range: bytes=... 요청을 206 Partial Content + Content-Range/Content-Length 로 잘라 준다
 *   → 오프라인에서도 시크가 매끄럽게 된다.
 * - 저장하지 않은 MP3(약 400MB, Range 요청이 오고 가는 대용량 파일)는 Service Worker가
 *   가로채지 않고 브라우저 기본 처리에 그대로 맡긴다. (오프라인에서도 앱 화면은 열린다)
 * - 'wnp-audio-offline-v1' 캐시는 셸 캐시가 v42, v43… 으로 올라가도 절대 지우지 않는다.
 * - 페이지 이동은 network-first(온라인이면 최신, 오프라인이면 캐시된 셸).
 * - 정적 자산은 cache-first + 백그라운드 갱신.
 */
var CACHE_NAME = 'wnp-shell-v41';
var AUDIO_CACHE = 'wnp-audio-offline-v1';
var SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './assets/art-01.png',
  './assets/art-02.png',
  './assets/art-03.png',
  './assets/art-04.png',
  './assets/art-05.png',
  './assets/art-06.png',
  './assets/art-07.png',
  './assets/art-08.png',
  './assets/art-09.png',
  './assets/art-10.png',
  './assets/art-11.png',
  './assets/art-12.png',
  './assets/art-13.png',
  './assets/art-14.png',
  './assets/art-15.png',
  './assets/art-16.png',
  './assets/art-17.png',
  './assets/art-18.png',
  './assets/art-19.png',
  './assets/art-20.png',
  './assets/album-emo.png',
  './assets/album-autotune.png',
  './assets/album-night.png',
  './assets/album-rewind.png',
  './assets/album-cypher.png',
  './assets/album-arcade.png',
  './assets/album-subway.png',
  './assets/album-rebel.png',
  './assets/album-mars.png',
  './assets/album-minkyong.png',
  './assets/album-transfer.png',
  './assets/album-fragile.png',
  './assets/album-eve808.png',
  './assets/album-mirror2am.png',
  './assets/album-gini.png',
  './assets/album-satgati.png',
  './assets/album-cold-alley.png',
  './assets/album-gray-window.png',
  './assets/album-menhera-obsess.png',
  './assets/album-scream-overload.png',
  './assets/album-hype-spark.png',
  './assets/album-sharp-logic.png',
  './assets/album-xmas-glow.png',
  './assets/album-citypop.png',
  './assets/album-hype-pop.png',
  './assets/album-violet-dream.png',
  './assets/album-lofi-midnight.png',
  './assets/album-youth-teen.png',
  './assets/album-classic-boombap.png',
  './assets/album-dreamy-cloud.png',
  './assets/album-hype-energy.png',
  './assets/album-acoustic-indie.png',
  './assets/album-dark-moody.png',
  './assets/album-rainy-cafe.png',
  './assets/album-hanriver-drive.png',
  './assets/album-jazz-vinyl.png',
  './assets/album-street-drip.png',
  './assets/album-winter-snow.png',
  './assets/album-gym-grind.png',
  './assets/album-funk-groove.png',
  './assets/album-city-noir.png',
  './assets/album-road-trip.png',
  './assets/album-finale-crown.png',
  './assets/album-seoul-rain.png',
  './assets/album-neon-skate.png',
  './assets/album-velvet-emo.png',
  './assets/album-retro-boom.png',
  './assets/album-cyber-auto.png',
  './assets/album-garage-drill.png',
  './assets/album-iron-trap.png',
  './assets/album-tunnel-run.png',
  './assets/album-pojang-jazz.png',
  './assets/album-final-cypher.png',
  './assets/album-quick-flip.png',
  './assets/album-kimi-wa-doko-e.png',
  './assets/album-4am-clockhand.png',
  './assets/art-warm-xmas.png',
  './assets/icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(SHELL);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        // [v38] 사용자가 오프라인 저장한 곡 캐시는 셸 버전이 올라가도 지우지 않는다
        if (key !== CACHE_NAME && key !== AUDIO_CACHE) return caches.delete(key);
        return null;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  // [v38] 오프라인 저장한 .mp3 만 가로채 Range(206) 지원으로 서빙한다.
  // 저장하지 않은 .mp3 · 기타 대용량 미디어는 예전처럼 그대로 통과 (Range 요청·부분 다운로드 안전)
  if (/\.mp3$/i.test(url.pathname)) {
    event.respondWith(serveMp3(req, url));
    return;
  }
  var isAudio = req.destination === 'audio' ||
    req.headers.has('range');
  if (isAudio) return;

  // 페이지 이동: network-first, 오프라인이면 캐시된 셸
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        // 곡 공유용 OG 스텁(t/<id>/)은 앱 셸 캐시를 덮어쓰지 않는다
        if (res && res.ok && res.type === 'basic' && !/\/t\/[^\/]+\/?$/.test(url.pathname)) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put('./index.html', copy);
          });
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (cached) {
          if (cached) return cached;
          return caches.match('./');
        });
      })
    );
    return;
  }

  // 정적 자산: cache-first + 백그라운드 갱신
  event.respondWith(
    caches.match(req).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy);
          });
        }
        return res;
      }).catch(function () {
        return cached;
      });
      return cached || network;
    })
  );
});

/* ============================================================
   [v38] 오프라인 저장한 MP3 서빙 — Range 요청을 206으로 잘라 준다
   - 'wnp-audio-offline-v1' 에 없는 곡은 평소처럼 네트워크로 그대로 넘긴다.
   - 오프라인인데 저장하지 않은 곡이면 504를 돌려준다 (앱이 재생 실패를 안내).
   ============================================================ */
var mp3Bufs = {};
var mp3BufOrder = [];

function readCachedBuffer(url, cached) {
  if (mp3Bufs[url]) return Promise.resolve(mp3Bufs[url]);
  return cached.arrayBuffer().then(function (buf) {
    mp3Bufs[url] = buf;
    mp3BufOrder.push(url);
    while (mp3BufOrder.length > 3) {
      delete mp3Bufs[mp3BufOrder.shift()];
    }
    return buf;
  });
}

function sliceForRange(buf, range) {
  var total = buf.byteLength;
  var base = { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes' };
  if (!range) {
    var h0 = { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Length': String(total) };
    return new Response(buf, { status: 200, statusText: 'OK', headers: h0 });
  }
  var m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
  var start = 0, end = total - 1;
  if (m) {
    if (m[1] === '' && m[2] !== '') {
      // bytes=-N : 마지막 N바이트
      start = Math.max(0, total - parseInt(m[2], 10));
      end = total - 1;
    } else {
      start = (m[1] === '') ? 0 : parseInt(m[1], 10);
      end = (m[2] === '') ? total - 1 : Math.min(total - 1, parseInt(m[2], 10));
    }
  }
  if (isNaN(start) || isNaN(end) || start < 0 || start > end || start >= total) {
    return new Response('', {
      status: 416, statusText: 'Range Not Satisfiable',
      headers: { 'Content-Range': 'bytes */' + total, 'Accept-Ranges': 'bytes' }
    });
  }
  var slice = buf.slice(start, end + 1);
  var h = {
    'Content-Type': 'audio/mpeg',
    'Accept-Ranges': 'bytes',
    'Content-Range': 'bytes ' + start + '-' + end + '/' + total,
    'Content-Length': String(slice.byteLength)
  };
  return new Response(slice, { status: 206, statusText: 'Partial Content', headers: h });
}

function serveMp3(req, url) {
  return caches.open(AUDIO_CACHE).then(function (cache) {
    return cache.match(url.href).then(function (cached) {
      if (cached) {
        return readCachedBuffer(url.href, cached).then(function (buf) {
          return sliceForRange(buf, req.headers.get('range'));
        }).catch(function () {
          // 캐시를 읽지 못하면 네트워크로 폴백
          return fetch(req).catch(function () {
            return new Response('', { status: 504, statusText: 'Offline' });
          });
        });
      }
      return fetch(req).catch(function () {
        return new Response('', { status: 504, statusText: 'Offline — not saved' });
      });
    });
  }).catch(function () {
    return fetch(req).catch(function () {
      return new Response('', { status: 504, statusText: 'Offline' });
    });
  });
}
