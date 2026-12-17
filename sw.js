// Keep this name stable. Service-worker script updates discover a new
// deployment; releases must not depend on a manually edited cache version.
const CACHE = 'ava-ci-shell';
const RELEASE = '0.6.24';
// Unchanged dependencies keep their existing immutable URLs.
const ASSET_RELEASE = '0.6.19';
const LEGACY_CACHE_PREFIX = 'ava-ci-shell-';
const VERSIONED_INDEX = `./index.html?v=${RELEASE}`;
const SHELL = [`./src/domain/critical-poster.js?v=${RELEASE}`, './', `./src/release-notice.js?v=${RELEASE}`,  './assets/recovery-scenarios.png', `./src/domain/journey-comparison.js?v=${RELEASE}`, './recruit-return.js', VERSIONED_INDEX, './manifest.json', `./src/integration/firebase-media-bootstrap.js?v=${ASSET_RELEASE}`, `./src/integration/firebase-media-module.js?v=${ASSET_RELEASE}`, `./src/app.js?v=${RELEASE}`, `./src/user-edit.js?v=${ASSET_RELEASE}`, `./src/version.js?v=${RELEASE}`, `./src/styles.css?v=${RELEASE}`, `./src/domain/recovery-support.js?v=${ASSET_RELEASE}`, `./src/domain/recovery-journey.js?v=${RELEASE}`, `./src/domain/product-engine.js?v=${ASSET_RELEASE}`, `./src/domain/claim-engine.js?v=${ASSET_RELEASE}`, `./src/domain/premium-engine.js?v=${RELEASE}`, `./src/domain/flow-state.js?v=${ASSET_RELEASE}`, `./src/domain/verification.js?v=${ASSET_RELEASE}`, `./src/domain/frontstage-experience.js?v=${RELEASE}`, `./src/domain/plan-experience.js?v=${ASSET_RELEASE}`, `./src/domain/frontstage-render.js?v=${ASSET_RELEASE}`, `./src/domain/resource-layer.js?v=${ASSET_RELEASE}`, `./src/domain/input-format.js?v=${ASSET_RELEASE}`, `./src/data/data-api.js?v=${ASSET_RELEASE}`, `./src/data/storage.js?v=${ASSET_RELEASE}`, `./src/data/content.js?v=${ASSET_RELEASE}`, `./src/integration/return-context.js?v=${ASSET_RELEASE}`, `./src/integration/firebase-media.js?v=${ASSET_RELEASE}`, `./src/integration/firebase-auth.js?v=${ASSET_RELEASE}`, `./src/integration/firebase-user-media.js?v=${ASSET_RELEASE}`, `./src/integration/storage-policy.js?v=${ASSET_RELEASE}`, `./src/admin/official-config.js?v=${RELEASE}`];

function isOwnedCache(name) {
  return name === CACHE || name.startsWith(LEGACY_CACHE_PREFIX);
}

function isSameOrigin(request) {
  return new URL(request.url).origin === self.location.origin;
}

function isUpdateSensitive(request) {
  return request.mode === 'navigate' || ['script', 'style'].includes(request.destination);
}

function cacheResponse(request, response) {
  if (!response.ok || response.type !== 'basic') return Promise.resolve(response);
  const cacheKey = request.mode === 'navigate' ? VERSIONED_INDEX : request;
  return caches.open(CACHE).then(cache => cache.put(cacheKey, response.clone())).then(() => response);
}

function cachedFallback(request) {
  return (request.mode === 'navigate' ? caches.match(VERSIONED_INDEX) : caches.match(request)).then(response => response || Response.error());
}

self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(isOwnedCache).filter(key => key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.url.includes('script.google.com') || !isSameOrigin(request)) return;
  // Release metadata must be fetched online; stale cache cannot mandate an update.
  if (new URL(request.url).pathname.endsWith('/release.json')) return;
  if (isUpdateSensitive(request)) {
    const networkRequest = request.mode === 'navigate' ? new URL(VERSIONED_INDEX, request.url).href : request;
    const update = fetch(networkRequest, { cache: 'no-store' }).then(response => cacheResponse(request, response));
    event.respondWith(update.catch(() => cachedFallback(request)));
    return;
  }
  event.respondWith(
    fetch(request)
      .then(response => {
        event.waitUntil(cacheResponse(request, response));
        return response;
      })
      .catch(() => cachedFallback(request))
  );
});
