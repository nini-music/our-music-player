/* 우리 노래 플레이어 — 오프라인 캐시 Service Worker (wnp-shell-v44)
 *
 * - 앱 셸(html, manifest, 아이콘, 커버 아트)만 미리 캐시한다.
 * - [v38] 사용자가 오프라인 저장한 MP3(Cache 'wnp-audio-offline-v1')만 가로채서
 *   Range: bytes=... 요청을 206 Partial Content + Content-Range/Content-Length 로 잘라 준다
 *   → 오프라인에서도 시크가 매끄럽게 된다.
 * - [v42] 오프라인 저장한 MP3 목록을 메모리(savedAudio)에 들고 있다가, 그 곡만 가로챈다.
 *   저장하지 않은 MP3는 event.respondWith 를 아예 붙이지 않고 네트워크로 바로 통과시켜
 *   브라우저 기본 Range 스트리밍·선버퍼링을 그대로 쓰게 한다 (곡 전환 때 SW 왕복 없음).
 *   SW가 새로 깨어나 목록을 읽기 전에도, 오프라인이면 캐시를 직접 확인해 저장 곡을 서빙한다.
 * - 'wnp-audio-offline-v1' 캐시는 셸 캐시가 v44, v45… 으로 올라가도 절대 지우지 않는다.
 * - [v43] 앱 셸 캐시를 wnp-shell-v43 으로 올린다. 페이지는 load·visibilitychange 마다
 *   reg.update() 로 새 SW 를 확인해 캐시된 v41/v42 에서 바로 v43 으로 넘어온다.
 *   (오프라인 저장 MP3 만 가로채는 v42 규칙과 skipWaiting·clients.claim 는 그대로 유지)
 * - [v44] 싱글 「첫 해 뜨기 5분 전」 35mm 실사 커버를 SHELL 에 넣고 셸 캐시를 wnp-shell-v44 로 올린다.
 * - 페이지 이동은 network-first(온라인이면 최신, 오프라인이면 캐시된 셸).
 * - 정적 자산은 cache-first + 백그라운드 갱신.
 */
var CACHE_NAME = 'wnp-shell-v44';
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
  './assets/album-first-sunrise-5min.png',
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

/* ============================================================
   [v42] 오프라인 저장된 MP3 목록 — 메모리 맵(URL → 1)
   - SW가 깨어날 때 'wnp-audio-offline-v1'.keys() 로 한 번 채운다.
   - 페이지가 저장/해제/전체 삭제/동기화 때 postMessage 로 알려 주면 즉시 반영한다.
   - 아직 목록을 읽기 전(savedAudio === null)이나 목록에 없는 곡은
     온라인이면 event.respondWith 없이 그대로 통과시킨다.
   ============================================================ */
var savedAudio = null;
var savedAudioLoading = null;

function loadSavedAudio() {
  if (savedAudio) return Promise.resolve(savedAudio);
  if (savedAudioLoading) return savedAudioLoading;
  savedAudioLoading = caches.open(AUDIO_CACHE).then(function (cache) {
    return cache.keys();
  }).then(function (reqs) {
    var map = {};
    for (var i = 0; i < reqs.length; i++) map[reqs[i].url] = 1;
    savedAudio = map;
    savedAudioLoading = null;
    return map;
  }).catch(function () {
    savedAudio = {};
    savedAudioLoading = null;
    return savedAudio;
  });
  return savedAudioLoading;
}
loadSavedAudio();

self.addEventListener('message', function (event) {
  var msg = event.data || {};
  if (!msg || msg.type !== 'wnp-audio-cache') return;
  loadSavedAudio().then(function (map) {
    if (msg.op === 'add' && msg.url) {
      map[msg.url] = 1;
    } else if (msg.op === 'delete' && msg.url) {
      delete map[msg.url];
    } else if (msg.op === 'clear') {
      for (var k in map) if (Object.prototype.hasOwnProperty.call(map, k)) delete map[k];
    } else if (msg.op === 'sync') {
      savedAudio = null;
      loadSavedAudio();
    }
  });
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  // [v42] 오프라인 저장한 .mp3 또는 오프라인일 때만 가로채 Range(206) 지원으로 서빙한다.
  // 저장하지 않은 .mp3 는 온라인에서 event.respondWith 를 붙이지 않고 그대로 통과시켜
  // 브라우저 기본 Range 스트리밍·선버퍼링을 그대로 쓴다 (곡 전환 끊김 방지).
  if (/\.mp3$/i.test(url.pathname)) {
    var href = url.href;
    var knownSaved = !!(savedAudio && savedAudio[href]);
    var offline = !!(self.navigator && self.navigator.onLine === false);
    if (knownSaved || offline) {
      event.respondWith(serveMp3(req, url));
    }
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
