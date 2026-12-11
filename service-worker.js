const CACHE = 'stellar-v4-6-dreamspace';
const ASSETS = ["./", "./index.html", "./algorithms.js", "./app.css", "./app.js", "./chains.js", "./changelog.js", "./compare.js", "./courses.js", "./dashboard.js", "./data-courses.js", "./data-courses-expansion.js", "./data-experiments.js", "./data-metrics.js", "./db.js", "./digest.js", "./dreamscape.js", "./dreamscape-system-prompt.js", "./prompt-registry.js", "./dreamscape-schema.js", "./dreamscape-procedural.js", "./dreamscape-local-ai.js", "./dreamscape-embedded-ai.js", "./dreamscape-diagnostics.js", "./dreamscape-memory.js", "./dreamsim.js", "./engine.js", "./entities.js", "./entity-profile.js", "./entity-timeline.js", "./heatmap.js", "./hypotheses.js", "./icon-192.png", "./icon-512-maskable.png", "./icon-512.png", "./insights.js", "./integrity.js", "./journal.js", "./lab.js", "./manifest.json", "./mindcorpus.js", "./nexus.js", "./mindcorpus-core.js", "./mindcorpus-viz.js", "./media.js", "./night.js", "./patterns.js", "./period-compare.js", "./period.js", "./profile.js", "./score.js", "./analytics-hub.js", "./radar.js", "./reports.js", "./router.js", "./search.js", "./service-worker.js", "./session.js", "./settings.js", "./sleep.js", "./stella.js", "./store.js", "./three.min.js", "./utils.js", "./core-events.js", "./infrastructure-idb.js", "./secure-vault.js", "./domain-repositories.js", "./analytics-versions.js", "./analytics-runtime.js", "./analytics-worker.js", "./ai-orchestrator.js", "./nexus-expert-council.js", "./security.js", "./architecture.js", "./research-suite.js"];
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    // addAll is atomic from the installer's perspective: one missing critical
    // resource rejects installation and leaves the previous worker active.
    try {
      const cache = await caches.open(CACHE);
      await cache.addAll(ASSETS);
      await self.skipWaiting();
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('stellar-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);
  if (request.method !== 'GET' || requestUrl.origin !== self.location.origin || requestUrl.pathname.startsWith('/api/')) return;
  event.respondWith((async () => {
    let cache = null;
    try { cache = await caches.open(CACHE); const cached = await cache.match(request); if (cached) return cached; } catch (_) {}
    let response;
    try {
      response = await fetch(request);
    } catch (_) {
      // App-shell fallback is valid only for document navigations.
      if (request.mode === 'navigate' && cache) { try { return (await cache.match('./index.html')) || Response.error(); } catch (_) {} }
      return Response.error();
    }
    // A cache quota/open/write failure must never turn a successful network response into an error.
    if (cache && response && response.ok) { try { await cache.put(request, response.clone()); } catch (_) {} }
    return response;
  })());
});
