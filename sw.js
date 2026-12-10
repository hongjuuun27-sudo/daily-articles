/* Service worker for 오늘의 영어 아티클.
   This file lives next to index.html, so its default scope is the site
   directory (on GitHub Pages, /daily-articles/). Paths below are relative
   to this file and stay correct under that subpath.

   articles.json is network-first on purpose: the daily job only prepends
   an entry to that file. A reader who is online should see the new article
   without waiting for this worker to change. Previously fetched articles
   stay readable offline from the cache. */
var CACHE = "daily-articles-v1";

var SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./articles.json",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(SHELL.map(function (path) {
        return fetch(new Request(path, { cache: "reload" })).then(function (response) {
          if (!response.ok) {
            throw new Error("Precache failed for " + path + " (" + response.status + ")");
          }
          return store(cache, path, response);
        });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE) return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) return;
  // Never cache the worker script; the browser updates it on its own.
  if (url.pathname.endsWith("/sw.js")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, true));
    return;
  }
  if (url.pathname.endsWith("/articles.json")) {
    event.respondWith(networkFirst(request, false));
    return;
  }
  event.respondWith(cacheFirst(request));
});

self.addEventListener("message", function (event) {
  var data = event.data || {};
  if (data.type === "skipWaiting") {
    self.skipWaiting();
    return;
  }
  if (data.type === "version" && event.source) {
    event.source.postMessage({ type: "version", version: CACHE });
  }
});

function store(cache, key, response) {
  var headers = new Headers(response.headers);
  // fetch() already decoded the body. Keeping these headers makes the
  // replayed response unreadable, and Vary breaks later cache matches.
  headers.delete("Content-Encoding");
  headers.delete("Content-Length");
  headers.delete("Vary");
  return response.blob().then(function (body) {
    return cache.put(key, new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers: headers
    }));
  });
}

function matchCache(key) {
  return caches.match(key, { ignoreVary: true });
}

function networkFirst(request, navigation) {
  return fetch(request).then(function (response) {
    var cacheable = response && response.ok && (response.type === "basic" || response.type === "default");
    if (!cacheable) {
      return fromCache(request, navigation).then(function (cached) {
        return cached || response;
      });
    }
    // Finish writing the cache before answering, so an article that just
    // rendered is already available for the next offline open.
    var copy = response.clone();
    var shell = navigation ? response.clone() : null;
    return caches.open(CACHE).then(function (cache) {
      var writes = [store(cache, navigation ? "./index.html" : request.url, copy)];
      if (shell) writes.push(store(cache, "./", shell));
      return Promise.all(writes);
    }).then(function () {
      return response;
    }).catch(function () {
      return response;
    });
  }).catch(function () {
    return fromCache(request, navigation);
  });
}

function fromCache(request, navigation) {
  return matchCache(request.url).then(function (cached) {
    if (cached) return cached;
    if (!navigation) return matchCache("./articles.json");
    return matchCache("./index.html").then(function (shell) {
      if (shell) return shell;
      return matchCache("./");
    }).then(function (shell) {
      return shell || offlinePage();
    });
  });
}

function offlinePage() {
  var html = "<!doctype html><html lang=\"ko\"><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
    "<title>오늘의 영어 아티클</title>" +
    "<body style=\"margin:0;background:#f7f5f0;color:#1d1b18;font-family:sans-serif\">" +
    "<p style=\"padding:24px\">오프라인 상태예요. 한 번 연결한 뒤 다시 열어 주세요.</p>" +
    "</body></html>";
  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
}

function cacheFirst(request) {
  return caches.open(CACHE).then(function (cache) {
    return cache.match(request.url, { ignoreVary: true }).then(function (cached) {
      var update = fetch(request).then(function (response) {
        if (response && response.ok && (response.type === "basic" || response.type === "default")) {
          return store(cache, request.url, response.clone()).then(function () {
            return response;
          });
        }
        return response;
      }).catch(function () {
        return cached;
      });
      if (cached) {
        update.then(function (response) {
          if (response && response.body) response.body.cancel();
        }).catch(function () {});
        return cached;
      }
      return update.then(function (response) {
        return response || fetch(request);
      });
    });
  });
}
