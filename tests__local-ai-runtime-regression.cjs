const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname);
let active = 0, maxActive = 0, engineCreates = 0, engineUnloads = 0;
const mockEngine = {
  chat: { completions: { create: async () => {
    active++; maxActive = Math.max(maxActive, active);
    await new Promise(resolve => setTimeout(resolve, 12));
    active--;
    return { choices: [{ message: { content: '{"answer":"ok"}' } }] };
  } } },
  unload: async () => { engineUnloads++; }
};
const context = {
  window: { isSecureContext: true, S: { store: { data: () => ({ settings: { dreamscapeAllowRemoteRuntime: false } }) } } },
  navigator: { gpu: { requestAdapter: async () => ({}) }, userAgent: 'test', storage: {} },
  setTimeout, Promise, JSON, Number, Math, String, Error,
  __mockModule: { CreateMLCEngine: async () => { engineCreates++; return mockEngine; } },
  console
};
context.window.window = context.window;
let source = fs.readFileSync(path.join(root, 'dreamscape-local-ai.js'), 'utf8');
source = source.replace("import(LOCAL_PACKAGE_URL)", "Promise.resolve(globalThis.__mockModule)")
               .replace("import(PACKAGE_URL)", "Promise.resolve(globalThis.__mockModule)");
vm.runInNewContext(source, context);
(async () => {
  const api = context.window.DREAMSCAPE_LOCAL_AI;
  const [a,b] = await Promise.all([
    api.generate({model:'Qwen3-1.7B-q4f16_1-MLC',prompt:'A'}),
    api.generate({model:'Qwen3-1.7B-q4f16_1-MLC',prompt:'B'})
  ]);
  assert.match(a, /answer/); assert.match(b, /answer/);
  assert.equal(engineCreates, 1, 'same model should initialize once');
  assert.equal(maxActive, 1, 'shared GPU generation must be serialized');
  assert.equal(api.runtimeSource, 'same-origin');
  await api.load('Qwen3-0.6B-q4f16_1-MLC');
  assert.equal(engineCreates, 2, 'model switch initializes a new engine');
  assert.equal(engineUnloads, 1, 'old engine is unloaded before model switch');
  await api.unload();
  assert.equal(api.isLoaded, false);
  console.log('Local AI runtime regression PASS: local-first, serialized generation, model switching, unload');
})().catch(error => { console.error(error); process.exit(1); });
