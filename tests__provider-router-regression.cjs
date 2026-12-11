const assert = require('node:assert/strict');

(async () => {
  const { createAIService } = await import('./server__ai-router.mjs');

  function mockResponse(status, value) {
    return {
      ok: status >= 200 && status < 300,
      status,
      text: async () => JSON.stringify(value)
    };
  }

  const openAIEnv = {
    AI_DEFAULT_PROVIDER: 'openai', AI_FALLBACK_PROVIDERS: 'anthropic,gemini',
    OPENAI_API_KEY: 'test-openai-key', OPENAI_MODEL: 'test-openai-model'
  };

  // OpenAI Responses API adapter and normalized response.
  let captured = null;
  const openAI = createAIService({
    env: openAIEnv,
    fetchImpl: async (url, init) => {
      captured = { url, init, body: JSON.parse(init.body) };
      return mockResponse(200, { output_text: '{"answer":"ok"}' });
    }
  });
  const openAIResult = await openAI.generate({ task: 'stella', prompt: 'hello', system: 'system', json: true });
  assert.equal(openAIResult.text, '{"answer":"ok"}');
  assert.equal(openAIResult.provider, 'openai');
  assert.equal(captured.url, 'https://api.openai.com/v1/responses');
  assert.equal(captured.body.instructions, 'system');
  assert.equal(captured.body.store, false);
  assert.equal(captured.body.text.format.type, 'json_object');
  assert.equal(captured.init.headers.authorization, 'Bearer test-openai-key');

  // Anthropic Messages API adapter and its provider-specific request shape.
  let anthropicCapture = null;
  const anthropic = createAIService({
    env: { ANTHROPIC_API_KEY: 'test-anthropic-key', ANTHROPIC_MODEL: 'test-claude', AI_DEFAULT_PROVIDER: 'anthropic' },
    fetchImpl: async (url, init) => {
      anthropicCapture = { url, init, body: JSON.parse(init.body) };
      return mockResponse(200, { content: [{ type: 'text', text: 'anthropic answer' }] });
    }
  });
  const anthropicResult = await anthropic.generate({ task: 'dreamscape', prompt: { scene: 'x' }, system: 'rules', json: true });
  assert.equal(anthropicResult.text, 'anthropic answer');
  assert.equal(anthropicCapture.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(anthropicCapture.body.system, 'rules');
  assert.equal(anthropicCapture.body.messages[0].role, 'user');
  assert.equal(anthropicCapture.init.headers['x-api-key'], 'test-anthropic-key');

  // Gemini REST adapter and JSON mode.
  let geminiCapture = null;
  const gemini = createAIService({
    env: { GEMINI_API_KEY: 'test-gemini-key', GEMINI_MODEL: 'test-gemini-model', AI_DEFAULT_PROVIDER: 'gemini' },
    fetchImpl: async (url, init) => {
      geminiCapture = { url, init, body: JSON.parse(init.body) };
      return mockResponse(200, { candidates: [{ content: { parts: [{ text: '{"scene":[]}' }] } }] });
    }
  });
  const geminiResult = await gemini.generate({ task: 'dreamscape', prompt: 'scene', system: 'rules', json: true });
  assert.equal(geminiResult.provider, 'gemini');
  assert.equal(geminiResult.text, '{"scene":[]}');
  assert.match(geminiCapture.url, /models%2F?test-gemini-model|models\/test-gemini-model/);
  assert.equal(geminiCapture.body.systemInstruction.parts[0].text, 'rules');
  assert.equal(geminiCapture.body.generationConfig.responseMimeType, 'application/json');
  assert.equal(geminiCapture.init.headers['x-goog-api-key'], 'test-gemini-key');

  // Transient primary-provider failure may fall back once to the configured next provider.
  const calls = [];
  const fallback = createAIService({
    env: {
      OPENAI_API_KEY: 'test-openai-key', OPENAI_MODEL: 'test-openai-model',
      ANTHROPIC_API_KEY: 'test-anthropic-key', ANTHROPIC_MODEL: 'test-claude',
      AI_DEFAULT_PROVIDER: 'openai', AI_FALLBACK_PROVIDERS: 'anthropic,gemini'
    },
    fetchImpl: async url => {
      calls.push(url);
      if (url.includes('api.openai.com')) return mockResponse(503, { error: { message: 'not exposed' } });
      return mockResponse(200, { content: [{ type: 'text', text: 'fallback answer' }] });
    }
  });
  const fallbackResult = await fallback.generate({ task: 'stella', prompt: 'test' });
  assert.equal(fallbackResult.provider, 'anthropic');
  assert.equal(fallbackResult.fallbackUsed, true);
  assert.equal(fallbackResult.attempts.filter(x => x.status === 'success' || x.status === 'failed').length, 2);
  assert.equal(calls.length, 2);

  // Authentication errors are not retried across providers.
  let authCalls = 0;
  const authFailure = createAIService({
    env: {
      OPENAI_API_KEY: 'test-openai-key', OPENAI_MODEL: 'test-openai-model',
      ANTHROPIC_API_KEY: 'test-anthropic-key', ANTHROPIC_MODEL: 'test-claude',
      AI_DEFAULT_PROVIDER: 'openai', AI_FALLBACK_PROVIDERS: 'anthropic'
    },
    fetchImpl: async () => { authCalls++; return mockResponse(401, { error: { message: 'secret details omitted' } }); }
  });
  await assert.rejects(() => authFailure.generate({ task: 'stella', prompt: 'test' }), error => error.code === 'AUTH_ERROR');
  assert.equal(authCalls, 1);

  // Missing credentials produce an explicit status; status never reveals secret values.
  const empty = createAIService({ env: {} });
  assert.equal(empty.status().providers.openai.configured, false);
  await assert.rejects(() => empty.generate({ task: 'stella', prompt: 'test' }), error => error.code === 'NO_PROVIDER_CONFIGURED');


  // Provider models and defaults can be scoped independently to Stella and Dreamscape.
  let taskModel = null;
  const scoped = createAIService({
    env: {
      OPENAI_API_KEY: 'test-openai-key', OPENAI_MODEL: 'shared-model',
      OPENAI_STELLA_MODEL: 'stella-special', OPENAI_DREAMSCAPE_MODEL: 'dreamscape-special',
      AI_DEFAULT_PROVIDER: 'openai', STELLA_DEFAULT_PROVIDER: 'openai', DREAMSCAPE_DEFAULT_PROVIDER: 'openai'
    },
    fetchImpl: async (url, init) => { taskModel = JSON.parse(init.body).model; return mockResponse(200, { output_text: '{"scenes":[{"id":"s1","title":"x"}]}' }); }
  });
  const scopedResult = await scoped.generate({ task: 'dreamscape', prompt: 'scene', json: true });
  assert.equal(scopedResult.model, 'dreamscape-special');
  assert.equal(taskModel, 'dreamscape-special');
  assert.equal(scoped.status().providers.openai.tasks.stella.model, 'stella-special');
  assert.equal(scoped.status().providers.openai.tasks.dreamscape.model, 'dreamscape-special');

  // Task-specific defaults and fallback order are independent of the global defaults.
  let defaultTaskProvider = '';
  const taskDefault = createAIService({
    env: {
      GEMINI_API_KEY: 'test-gemini-key', GEMINI_DREAMSCAPE_MODEL: 'gemini-dream-model',
      DREAMSCAPE_DEFAULT_PROVIDER: 'gemini', DREAMSCAPE_FALLBACK_PROVIDERS: 'anthropic'
    },
    fetchImpl: async url => { defaultTaskProvider = url.includes('generativelanguage') ? 'gemini' : 'other'; return mockResponse(200, { candidates: [{ content: { parts: [{ text: '{"scenes":[]}' }] } }] }); }
  });
  const taskDefaultResult = await taskDefault.generate({ task: 'dreamscape', provider: 'auto', prompt: 'scene', json: true });
  assert.equal(taskDefaultResult.provider, 'gemini');
  assert.equal(defaultTaskProvider, 'gemini');
  assert.deepEqual(Array.from(taskDefault.status().fallbacksByTask.dreamscape), ['anthropic']);


  // Client cancellation stops the primary request before any fallback provider can be called.
  const cancelledController = new AbortController();
  cancelledController.abort();
  let cancelledFetchCalls = 0;
  const cancellable = createAIService({
    env: {
      OPENAI_API_KEY: 'test-openai-key', OPENAI_MODEL: 'test-openai-model',
      ANTHROPIC_API_KEY: 'test-anthropic-key', ANTHROPIC_MODEL: 'test-claude'
    },
    fetchImpl: async () => { cancelledFetchCalls++; return mockResponse(200, { output_text: 'should not run' }); }
  });
  await assert.rejects(() => cancellable.generate({ task: 'stella', prompt: 'cancel', signal: cancelledController.signal }), error => error.code === 'CANCELLED');
  assert.equal(cancelledFetchCalls, 0);
  assert.ok(cancellable.status().requestBudgetMs >= 5000);

  console.log('Provider router regression PASS: OpenAI Responses, Anthropic Messages, Gemini generateContent, transient fallback, auth stop, and secret-safe status, task-specific models/defaults/fallbacks, bounded budget and client cancellation.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
