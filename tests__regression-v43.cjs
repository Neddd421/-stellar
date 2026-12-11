const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname);

(async () => {
// NEXUS date windows and empty-period briefing behavior.
{
  const data = { nexusProjects: [], nexusBriefings: [] };
  let snapshotToRead = null, snapshotHost = null;
  const records = [
    { id: 'old', sourceKey: 'dream:old', title: 'Old', content: 'archive', date: '2024-01-01', tags: [] },
    { id: 'future', sourceKey: 'dream:future', title: 'Future', content: 'future', date: new Date(Date.now()+86400000).toISOString(), tags: [] },
    { id: 'recent', sourceKey: 'dream:recent', title: 'Recent', content: 'now', date: new Date().toISOString(), tags: [] }
  ];
  let generated = 0, lastToast = '';
  const S = { modules: {}, store: { data: () => data, updateData: fn => fn(data) },
    memory: { corpus: { records: () => records, buildLinks: () => [] } },
    utils: { esc: String, toast: x => { lastToast = x; } },
    router: { navigate() {} }, vault: {}, infrastructure: { idb: { getMemorySnapshot: async () => snapshotToRead } } };
  const ai = { generate: async () => { generated++; return '{}'; } };
  const context = { window: { S, DREAMSCAPE_LOCAL_AI: ai }, DREAMSCAPE_LOCAL_AI: ai, S, document: { getElementById: id => { if(id==='nx-snapshot-view')return snapshotHost||(snapshotHost={innerHTML:'',addEventListener(){}});return {textContent:'',innerHTML:'',addEventListener(){}}; } },
    crypto: require('node:crypto').webcrypto, Date, Math, JSON, Set, Map, Promise, Blob, URL, TextEncoder, TextDecoder,
    localStorage: { removeItem() {} }, alert() {}, confirm: () => true, prompt: () => null, console };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'nexus.js'), 'utf8'), context);
  const brief = S.nexus.makeBrief();
  assert.deepEqual(Array.from(brief.recent), ['recent']);
  await S.nexus.generateBriefing();
  assert.equal(generated, 1, 'recent record should still permit AI briefing');
  records.splice(0, records.length, { id: 'old', sourceKey: 'dream:old', title: 'Old', content: 'archive', date: '2024-01-01' });
  await S.nexus.generateBriefing();
  assert.equal(generated, 1, 'empty 14-day window must not send all-time fallback to AI');
  assert.match(lastToast, /нет материалов/i);
  records.splice(0, records.length, { id: 'r1', sourceKey: 'dream:r1', title: 'Snapshot row', content: 'text', date: '2026-12-10', tags: ['changed'], ai: null });
  snapshotToRead = { id: 'snap1', createdAt: new Date().toISOString(), count: 1, records: [{ id: 'r1', sourceKey: 'dream:r1', sourceId: 'r1', sourceType: 'dream', source: 'Dreams', title: 'Snapshot row', content: 'text', date: '2026-12-10', tags: [], ai: null }] };
  await S.nexus.viewSnapshot('snap1');
  assert.match(snapshotHost.innerHTML, /изменённых материалов/);
  assert.match(snapshotHost.innerHTML, /<b>1<\/b>/, 'tag-only snapshot changes must be counted');
}

// Shared relationship registry must include non-dream references and records beyond 600.
{
  const S = { memory: {}, store: { data: () => ({}) } };
  const context = { window: { S }, S, Date, Math, JSON, Set, Map };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'mindcorpus-core.js'), 'utf8'), context);
  const records = Array.from({ length: 605 }, (_, i) => ({ id: 'project:' + i, sourceId: String(i), sourceKey: 'project:' + i, title: 'Node ' + i, tags: [], raw: { id: String(i) } }));
  records[604].raw.lifeEventId = '0';
  const links = S.memory.corpus.buildLinks(records);
  assert.ok(links.some(x => x.a.id === 'project:0' && x.b.id === 'project:604' || x.b.id === 'project:0' && x.a.id === 'project:604'));
  records[0].tags = ['shared-a', 'shared-b']; records[604].tags = ['shared-a', 'shared-b'];
  assert.ok(S.memory.corpus.buildLinks(records).some(x => x.sharedTags.length >= 2));
  assert.ok(S.memory.corpus.references({ raw: { nested: { id: 'target' }, relatedTo: 'target', sourceKeys: ['source:1'] } }).includes('target'));
  const dense = Array.from({ length: 10000 }, (_, i) => ({ id: 'dense:' + i, sourceId: String(i), tags: ['generic'], raw: { id: String(i) } }));
  assert.equal(S.memory.corpus.buildLinks(dense).length, 0, 'very common single tags must not create quadratic cliques');
  dense[9999].raw.dreamId = '0';
  assert.ok(S.memory.corpus.buildLinks(dense).some(x => x.a.id === 'dense:0' && x.b.id === 'dense:9999' || x.b.id === 'dense:0' && x.a.id === 'dense:9999'), 'explicit references remain available beyond the semantic frequency filter');
}

// Data Quality Center scans the full collection, including records after index 500.
{
  const dreams = Array.from({ length: 502 }, (_, i) => ({ id: 'd' + i, title: 'Dream ' + i, description: 'text', date: '2026-01-01' }));
  dreams[501] = { id: 'd501', title: 'Dream 500', description: 'duplicate', date: '2026-01-01' };
  const data = { dreams, knowledgeEntries: [{ title: '', body: '' }], experiments: [], experimentLogs: [{ id: 'orphan-log', experimentId: 'missing' }], myCourses: ['course-1'], mindCorpusAnnotations: [{ sourceKey: 'dream:d1', ai: { summary: 'annotation' }, updatedAt: '2026-01-01' }], nexusMemorySnapshots: [{ id: 'snap1', fingerprint: 'abc', count: 10, createdAt: '2026-01-01' }] };
  const S = { modules: {}, store: { data: () => data, updateData: fn => fn(data) },
    memory: { corpus: { collections: [{ key: 'dreams' }, { key: 'knowledgeEntries' }, { key: 'experiments' }, { key: 'experimentLogs' }, { key: 'myCourses' }, { key: 'mindCorpusAnnotations' }, { key: 'nexusMemorySnapshots' }] } },
    utils: { esc: String, toast() {}, dedupeTags: x => x, today: () => '2026-12-10' } };
  const context = { window: { S }, S, Date, Math, JSON, Set, Map, Blob, URL, confirm: () => true, document: {}, console };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'research-suite.js'), 'utf8'), context);
  const report = S.research.quality.scan();
  assert.ok(report.duplicates.some(x => x.a === 'd500' && x.b === 'd501'), 'duplicate detection must include rows after 500');
  assert.ok(report.issues.some(x => x.collection === 'knowledgeEntries' && /без ID/.test(x.msg)));
  assert.ok(report.issues.some(x => x.collection === 'experimentLogs' && /отсутствующую запись experiments/.test(x.msg)));
  assert.equal(report.scanned.dreams, 502);
  assert.ok(!report.issues.some(x => x.collection === 'myCourses'), 'primitive course references must not be misreported as malformed objects');
  assert.ok(!report.issues.some(x => ['mindCorpusAnnotations','nexusMemorySnapshots'].includes(x.collection)), 'metadata and annotation collections must be scanned without false empty/ID warnings');
}

// Project tag CRUD, user-visible version history, and release documentation stay aligned.
{
  const nexus = fs.readFileSync(path.join(root, 'nexus.js'), 'utf8');
  const mind = fs.readFileSync(path.join(root, 'mindcorpus.js'), 'utf8');
  const readme = fs.readFileSync(path.join(root, 'README_RU.md'), 'utf8');
  assert.ok(nexus.includes("'nxProjectTags'") && nexus.includes('x.tags=tags.split'), 'project tags must be created and edited');
  assert.ok(nexus.includes('tags:(i.tags||[]).slice()'), 'idea promotion must preserve tags');
  assert.ok(mind.includes('function showVersions(') && mind.includes('data-restore=') && mind.includes('Восстановить эту версию'), 'version history must be visible and restorable');
  assert.match(readme, /Текущая версия проекта — v4\.6/);
  assert.doesNotMatch(readme, /Текущая версия проекта — v4\.1/);
}

// Service worker: failed precache must reject install; activate must preserve foreign caches;
// fetch fallback must be limited to navigations.
{
  const source = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8');
  const listeners = {}, deleted = [], opened = [], foreign = new Map([['other-app-cache', new Map()]]);
  let addAllFails = true, networkFails = true, putFails = false, cacheOpenFails = false;
  const cache = { addAll: async () => { if (addAllFails) throw new Error('offline'); }, match: async req => req === './index.html' ? { body: 'shell' } : null,
    put: async () => { if (putFails) throw new Error('quota'); } };
  const caches = { open: async name => { opened.push(name); if (cacheOpenFails) throw new Error('cache unavailable'); return cache; }, delete: async name => { deleted.push(name); return true; },
    keys: async () => ['stellar-v4-2', 'other-app-cache', 'stellar-old'] , match: async req => req === './index.html' ? { body: 'shell' } : null };
  let skippedWaiting = 0;
  const self = { location: { origin: 'https://stellar.test' }, clients: { claim: async () => {} }, skipWaiting: async () => { skippedWaiting++; },
    addEventListener: (name, fn) => { listeners[name] = fn; } };
  const context = { self, caches, fetch: async () => { if (networkFails) throw new Error('offline'); return { ok: true, status: 200, body: 'network', clone(){ return this; } }; }, URL, Response, Promise, console };
  vm.runInNewContext(source, context);
  let installError = false, installPromise; listeners.install({ waitUntil: p => { installPromise = p; } }); try { await installPromise; } catch { installError = true; }
  assert.equal(installError, true);
  assert.ok(deleted.includes('stellar-v4-6-dreamspace') || deleted.includes('stellar-v4-6'));
  assert.equal(skippedWaiting, 0, 'worker must not activate after incomplete precache');
  addAllFails = false;
  listeners.install({ waitUntil: p => { installPromise = p; } }); await installPromise;
  assert.equal(skippedWaiting, 1, 'worker may activate after successful full precache');
  let activatePromise; listeners.activate({ waitUntil: p => { activatePromise = p; } }); await activatePromise;
  assert.ok(!deleted.includes('other-app-cache'));
  assert.ok(deleted.includes('stellar-v4-2'));
  let apiIntercepted = false;
  listeners.fetch({ request: { method: 'GET', url: 'https://stellar.test/api/health', mode: 'cors' }, respondWith: () => { apiIntercepted = true; } });
  assert.equal(apiIntercepted, false, 'API health must bypass the static app-shell cache');
  const makeRequest = mode => ({ method: 'GET', url: 'https://stellar.test/missing.js', mode });
  let navResponse, assetResponse;
  listeners.fetch({ request: makeRequest('navigate'), respondWith: p => { navResponse = p; } });
  listeners.fetch({ request: makeRequest('no-cors'), respondWith: p => { assetResponse = p; } });
  assert.equal((await navResponse).body, 'shell');
  assert.equal((await assetResponse).type, 'error');
  networkFails = false; putFails = true; let cachedWriteFailureResponse;
  listeners.fetch({ request: makeRequest('no-cors'), respondWith: p => { cachedWriteFailureResponse = p; } });
  assert.equal((await cachedWriteFailureResponse).body, 'network', 'cache quota errors must not discard a valid network response');
  cacheOpenFails = true; let cacheOpenFailureResponse;
  listeners.fetch({ request: makeRequest('no-cors'), respondWith: p => { cacheOpenFailureResponse = p; } });
  assert.equal((await cacheOpenFailureResponse).body, 'network', 'CacheStorage open failures must not discard a valid network response');
}

console.log('STELLAR v4.3 targeted regressions: PASS');
})().catch(error => { console.error(error); process.exitCode = 1; });
