const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close(error => error ? reject(error) : resolve(port));
    });
  });
}

(async () => {
  const port = await freePort();
  const root = path.join(__dirname);
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: root,
    env: {
      ...process.env,
      HOST: '127.0.0.1', PORT: String(port),
      OPENAI_API_KEY: '', OPENAI_MODEL: '', OPENAI_STELLA_MODEL: '', OPENAI_DREAMSCAPE_MODEL: '',
      ANTHROPIC_API_KEY: '', ANTHROPIC_MODEL: '', ANTHROPIC_STELLA_MODEL: '', ANTHROPIC_DREAMSCAPE_MODEL: '',
      GEMINI_API_KEY: '', GEMINI_MODEL: '', GEMINI_STELLA_MODEL: '', GEMINI_DREAMSCAPE_MODEL: ''
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let output = '';
  child.stdout.on('data', chunk => { output += chunk.toString(); });
  child.stderr.on('data', chunk => { output += chunk.toString(); });
  const base = `http://127.0.0.1:${port}`;
  try {
    let healthResponse = null;
    for (let attempt = 0; attempt < 50; attempt++) {
      if (child.exitCode !== null) throw new Error('server exited early: ' + output);
      try { healthResponse = await fetch(base + '/api/health'); if (healthResponse.ok) break; }
      catch (_) { await new Promise(resolve => setTimeout(resolve, 50)); }
    }
    assert.ok(healthResponse?.ok, 'health endpoint should become available: ' + output);
    assert.match(healthResponse.headers.get('cache-control') || '', /no-store/i);
    const health = await healthResponse.json();
    assert.equal(health.status, 'ok');
    assert.equal(health.providers.openai.tasks.stella.configured, false);
    assert.equal(health.providers.openai.tasks.dreamscape.configured, false);

    const app = await fetch(base + '/');
    assert.equal(app.status, 200);
    assert.match(await app.text(), /STELLAR v4\.6/);
    const schema = await fetch(base + '/schemas/dreamscape-scene-graph.schema.json');
    assert.equal(schema.status, 200);
    assert.equal((await schema.json()).$id, 'https://stellar.local/schemas/dreamscape-scene-graph-v1.json');

    const missingConfig = await fetch(base + '/api/ai/generate', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ task: 'stella', provider: 'openai', prompt: 'test' })
    });
    assert.equal(missingConfig.status, 503);
    assert.equal((await missingConfig.json()).code, 'NO_PROVIDER_CONFIGURED');

    const invalidTask = await fetch(base + '/api/ai/generate', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ task: 'unknown', provider: 'openai', prompt: 'test' })
    });
    assert.equal(invalidTask.status, 400);
    assert.equal((await invalidTask.json()).code, 'INVALID_TASK');

    for (const url of ['/.env', '/server.mjs', '/server/ai-router.mjs', '/package.json']) {
      const response = await fetch(base + url);
      assert.equal(response.status, 404, `${url} should not be publicly served`);
    }
    console.log('Server smoke PASS: same-origin app, uncached health, schema delivery, safe no-key diagnostics, payload validation, and private backend paths.');
  } finally {
    child.kill('SIGTERM');
    await new Promise(resolve => child.once('exit', resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
