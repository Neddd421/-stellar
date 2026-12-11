const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname);
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const base = { window: { S: { data: { COURSE_CATALOG: Array.from({length:15},(_,i)=>({id:'base-'+i})) } } } };
base.window.window = base.window;
vm.runInNewContext(read('data-courses-expansion.js'), base);
assert.equal(base.window.STELLAR_COURSE_EXPANSION.count, 40);
assert.equal(base.window.S.data.COURSE_CATALOG.length, 55);
for (const c of base.window.S.data.COURSE_CATALOG.slice(15)) {
  assert.equal(c.modules.length, 5);
  assert.ok(c.learningOutcomes.length >= 3);
  assert.ok(c.assessment.length >= 3);
  assert.ok(c.safetyNote);
}
const expCtx = { window: {} };
vm.runInNewContext(read('data-experiments.js'), expCtx);
assert.equal(expCtx.window.STELLAR_EXPERIMENT_CATALOG.length, 30);
for (const e of expCtx.window.STELLAR_EXPERIMENT_CATALOG) {
  assert.ok(e.hypothesis && e.design && e.metric && e.analysis);
  assert.equal(e.steps.length, 4);
  assert.ok(e.limitations.length >= 3);
  assert.ok(e.safety);
}
const ai = read('dreamscape-local-ai.js');
assert.ok(ai.includes("'./vendor/web-llm/index.js'"));
assert.ok(ai.includes("settings().dreamscapeAllowRemoteRuntime !== true"));
assert.ok(ai.includes('generationQueue'));
const html = read('index.html');
assert.ok(html.indexOf('data-courses-expansion.js') < html.indexOf('<script src="courses.js"'));
assert.ok(html.indexOf('data-experiments.js') < html.indexOf('<script src="lab.js"'));
const labData = { experiments: [], experimentLogs: [], myCourses: [] };
let route = '';
const labContext = {
  window: { S: {
    modules: {}, data: {},
    utils: { uid: () => 'exp-test-1', toast() {}, esc: String, today: () => '2026-01-01' },
    store: { data: () => labData, updateData: fn => fn(labData) },
    router: { navigate: name => { route = name; } }
  }, STELLAR_EXPERIMENT_CATALOG: expCtx.window.STELLAR_EXPERIMENT_CATALOG },
  confirm: () => true, document: { getElementById: () => ({ value: '5' }) }, Date, Math, Number, JSON, Set, Map
};
labContext.S = labContext.window.S; labContext.window.window = labContext.window; labContext.window.S = labContext.S;
vm.runInNewContext(read('lab.js'), labContext);
labContext.S.modules.lab.startCatalogExperiment(0);
assert.equal(labData.experiments.length, 1);
assert.equal(labData.experiments[0].catalogId, expCtx.window.STELLAR_EXPERIMENT_CATALOG[0].id);
assert.equal(labData.experiments[0].status, 'active');
assert.equal(route, 'lab');
const sw = read('service-worker.js');
assert.ok(sw.includes('stellar-v4-6'));
assert.ok(sw.includes('data-courses-expansion.js') && sw.includes('data-experiments.js'));
console.log('STELLAR v4.4 expansion smoke PASS: +40 courses, +30 protocols, offline-first runtime contract');
