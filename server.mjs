import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, stat } from 'node:fs/promises';
import { createAIService } from './server__ai-router.mjs';
import { ProviderError } from './server__ai-providers.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const rateLimit = new Map();

function loadDotEnv() {
  // Minimal .env reader; existing process variables always take precedence.
  return readFile(path.join(ROOT, '.env'), 'utf8').then(text => {
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!m || Object.hasOwn(process.env, m[1])) continue;
      let value = m[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      process.env[m[1]] = value;
    }
  }).catch(() => {});
}

function sendJSON(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(body), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error('Request body exceeds the configured limit.');
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function checkRateLimit(req) {
  const key = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = rateLimit.get(key) || { start: now, count: 0 };
  if (now - entry.start > 60_000) { entry.start = now; entry.count = 0; }
  entry.count += 1;
  rateLimit.set(key, entry);
  if (entry.count > 30) return false;
  if (rateLimit.size > 500) {
    for (const [k, v] of rateLimit) if (now - v.start > 120_000) rateLimit.delete(k);
  }
  return true;
}

function validatePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw Object.assign(new Error('JSON object required.'), { status: 400, code: 'INVALID_REQUEST' });
  if (!['stella', 'dreamscape'].includes(payload.task)) throw Object.assign(new Error('task must be stella or dreamscape.'), { status: 400, code: 'INVALID_TASK' });
  if (!['auto', 'openai', 'anthropic', 'gemini'].includes(String(payload.provider || 'auto').toLowerCase())) throw Object.assign(new Error('Unsupported provider.'), { status: 400, code: 'INVALID_PROVIDER' });
  if (!(typeof payload.prompt === 'string' || (payload.prompt && typeof payload.prompt === 'object'))) throw Object.assign(new Error('prompt is required.'), { status: 400, code: 'INVALID_PROMPT' });
  if (typeof payload.system === 'string' && payload.system.length > 16000) throw Object.assign(new Error('system prompt is too large.'), { status: 400, code: 'PROMPT_TOO_LARGE' });
  if (typeof payload.prompt === 'string' && payload.prompt.length > 180000) throw Object.assign(new Error('prompt is too large.'), { status: 400, code: 'PROMPT_TOO_LARGE' });
  if (payload.prompt && typeof payload.prompt === 'object' && Buffer.byteLength(JSON.stringify(payload.prompt)) > 180000) throw Object.assign(new Error('prompt is too large.'), { status: 400, code: 'PROMPT_TOO_LARGE' });
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.obj': 'text/plain; charset=utf-8', '.stl': 'model/stl', '.bin': 'application/octet-stream'
};

async function serveStatic(req, res, pathname) {
  if (!['GET', 'HEAD'].includes(req.method)) { sendJSON(res, 405, { error: 'Method not allowed.' }); return; }
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { sendJSON(res, 400, { error: 'Invalid path.' }); return; }
  if (decoded.split('/').some(part => part.startsWith('.')) || decoded.startsWith('/server/') || decoded.startsWith('/tests/') || decoded.startsWith('/server__') || decoded.startsWith('/tests__') || decoded === '/server.mjs' || /^\/package(?:-lock)?\.json$/i.test(decoded)) {
    sendJSON(res, 404, { error: 'Not found.' }); return;
  }
  const relative = decoded === '/' ? 'index.html' : decoded === '/schemas/dreamscape-scene-graph.schema.json' ? 'schemas__dreamscape-scene-graph.schema.json' : decoded.replace(/^\/+/, '');
  const file = path.resolve(ROOT, relative);
  if (!file.startsWith(ROOT + path.sep) && file !== path.join(ROOT, 'index.html')) { sendJSON(res, 403, { error: 'Forbidden.' }); return; }
  try {
    const info = await stat(file);
    if (!info.isFile()) throw new Error('Not a file');
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'content-length': data.length, 'x-content-type-options': 'nosniff', 'cache-control': path.basename(file) === 'service-worker.js' ? 'no-cache' : 'public, max-age=300' });
    if (req.method === 'HEAD') res.end(); else res.end(data);
  } catch {
    sendJSON(res, 404, { error: 'Not found.' });
  }
}

await loadDotEnv();
const PORT = Math.max(1, Math.min(65535, Number(process.env.PORT) || 8787));
const HOST = process.env.HOST || '127.0.0.1';
const MAX_BODY_BYTES = Math.max(4096, Math.min(1024 * 1024, Number(process.env.AI_MAX_REQUEST_BYTES) || 256 * 1024));
const aiService = createAIService({ env: process.env, logger: event => {
  // Metadata only; prompts, completions, keys and provider response bodies are never logged.
  const requestId = event.requestId || 'unassigned';
  console.info(JSON.stringify({ at: new Date().toISOString(), requestId, ...event }));
} });

const server = http.createServer(async (req, res) => {
  const requestId = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  let url;
  try { url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`); }
  catch { sendJSON(res, 400, { error: 'Invalid request URL.' }); return; }

  if (url.pathname === '/api/health' && req.method === 'GET') {
    sendJSON(res, 200, aiService.status());
    return;
  }
  if (url.pathname === '/api/ai/generate' && req.method === 'POST') {
    if (!checkRateLimit(req)) { sendJSON(res, 429, { error: 'Local request limit reached. Try again shortly.', code: 'LOCAL_RATE_LIMIT', requestId }); return; }
    const controller = new AbortController();
    req.on('aborted', () => controller.abort());
    res.on('close', () => { if (!res.writableEnded) controller.abort(); });
    try {
      const raw = await readBody(req);
      if (controller.signal.aborted) return;
      let payload;
      try { payload = JSON.parse(raw); } catch { throw Object.assign(new Error('Request body must be valid JSON.'), { status: 400, code: 'INVALID_JSON' }); }
      validatePayload(payload);
      const started = Date.now();
      const result = await aiService.generate({ ...payload, requestId, signal: controller.signal });
      console.info(JSON.stringify({ at: new Date().toISOString(), requestId, task: payload.task, provider: result.provider, model: result.model, fallbackUsed: result.fallbackUsed, durationMs: Date.now() - started, status: 'success' }));
      sendJSON(res, 200, { ...result, requestId });
    } catch (error) {
      if (controller.signal.aborted || res.destroyed) return;
      const status = Number(error.status) || (error.code === 'NO_PROVIDER_CONFIGURED' ? 503 : error.code === 'RATE_LIMIT' ? 429 : error instanceof ProviderError ? 502 : 400);
      console.warn(JSON.stringify({ at: new Date().toISOString(), requestId, status, code: error.code || 'REQUEST_ERROR' }));
      sendJSON(res, status, { error: error.message || 'AI request failed.', code: error.code || 'REQUEST_ERROR', attempts: error.attempts || [], requestId });
    }
    return;
  }
  if (url.pathname.startsWith('/api/')) { sendJSON(res, 404, { error: 'API route not found.' }); return; }
  await serveStatic(req, res, url.pathname);
});

server.listen(PORT, HOST, () => {
  console.info(`STELLAR server ready at http://${HOST}:${PORT}`);
  console.info(JSON.stringify(aiService.status()));
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
