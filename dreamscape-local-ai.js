/** DREAMSCAPE + Stella shared on-device runtime.
 * Offline-first: use a same-origin WebLLM bundle. Remote runtime loading is opt-in.
 * Model weights must already be cached by WebLLM or be hosted in the configured
 * same-origin model cache; this file never silently uploads prompts to a service.
 */
(() => {
  'use strict';
  const LOCAL_PACKAGE_URL = './vendor/web-llm/index.js';
  const PACKAGE_URL = 'https://esm.sh/@mlc-ai/web-llm@0.2.87';
  const MODELS = {
    'Qwen3-1.7B-q4f16_1-MLC': { label: 'Qwen3 1.7B · сбалансированная', tier: 'balanced' },
    'Qwen3-0.6B-q4f16_1-MLC': { label: 'Qwen3 0.6B · облегчённая', tier: 'light' }
  };
  let modulePromise = null, engine = null, activeModel = '', loading = null, loadQueue = Promise.resolve(), generationQueue = Promise.resolve();
  let runtimeSource = 'не загружен';

  function settings() { return window.S?.store?.data?.()?.settings || {}; }
  function supportedModels() { return Object.keys(MODELS).map(id => ({ id, ...MODELS[id] })); }
  function capability() {
    const gpu = !!navigator.gpu, secure = !!window.isSecureContext;
    return { webgpu: gpu, secure, userAgent: navigator.userAgent, storage: !!navigator.storage?.estimate,
      localRuntimeConfigured: true, remoteRuntimeAllowed: settings().dreamscapeAllowRemoteRuntime === true,
      runtimeSource, loaded: !!engine, activeModel };
  }
  async function getModule() {
    if (modulePromise) return modulePromise;
    modulePromise = (async () => {
      try {
        const local = await import(LOCAL_PACKAGE_URL);
        runtimeSource = 'same-origin';
        return local;
      } catch (localError) {
        if (settings().dreamscapeAllowRemoteRuntime !== true) {
          throw new Error('Локальный WebLLM runtime не найден (' + LOCAL_PACKAGE_URL + '). Добавь vendor bundle для автономной установки или явно разреши загрузку runtime из сети. Сетевой fallback выключен по умолчанию.');
        }
        try {
          const remote = await import(PACKAGE_URL);
          runtimeSource = 'CDN (разрешён настройкой)';
          return remote;
        } catch (remoteError) {
          modulePromise = null;
          throw new Error('Не удалось загрузить WebLLM runtime: ' + remoteError.message);
        }
      }
    })();
    try { return await modulePromise; } catch (error) { modulePromise = null; throw error; }
  }
  function load(modelId, onProgress) {
    modelId = MODELS[modelId] ? modelId : 'Qwen3-1.7B-q4f16_1-MLC';
    const requestedModel = modelId;
    const task = loadQueue.then(async () => {
      if (!window.isSecureContext) throw new Error('Для WebGPU нужен HTTPS или localhost.');
      if (!navigator.gpu) throw new Error('WebGPU недоступен. Нужен совместимый браузер и GPU.');
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) throw new Error('Браузер не смог получить GPU-адаптер.');
      if (engine && activeModel === requestedModel) return engine;
      if (engine) { try { await engine.unload(); } catch (_) {} engine = null; activeModel = ''; }
      const webllm = await getModule();
      if (typeof webllm.CreateMLCEngine !== 'function') throw new Error('В выбранном WebLLM runtime отсутствует CreateMLCEngine.');
      const next = await webllm.CreateMLCEngine(requestedModel, {
        initProgressCallback: report => { if (typeof onProgress === 'function') onProgress(report); },
        logLevel: 'WARN'
      });
      engine = next; activeModel = requestedModel;
      return engine;
    });
    loading = task;
    loadQueue = task.catch(() => {});
    return task.finally(() => { if (loading === task) loading = null; });
  }
  async function generate({ model, system, prompt, onProgress, onToken, temperature = 0.15, maxTokens = 3000, json = true } = {}) {
    // WebLLM engine calls are serialized: concurrent Stella/DREAMSCAPE requests
    // must not interleave generation state on the same GPU context.
    const task = generationQueue.then(async () => {
      const llm = await load(model, onProgress);
      const messages = [];
      if (system) messages.push({ role: 'system', content: String(system).slice(0, 16000) });
      messages.push({ role: 'user', content: typeof prompt === 'string' ? prompt : JSON.stringify(prompt ?? '') });
      const options = { messages, temperature: Number.isFinite(temperature) ? Math.max(0, Math.min(1, temperature)) : 0.15,
        max_tokens: Math.max(64, Math.min(6000, Number(maxTokens) || 3000)) };
      if (json) options.response_format = { type: 'json_object' };
      const result = await llm.chat.completions.create(options);
      const content = result?.choices?.[0]?.message?.content;
      if (!content || !String(content).trim()) throw new Error('Локальная модель вернула пустой ответ.');
      if (typeof onToken === 'function') onToken(content);
      return content;
    });
    generationQueue = task.catch(() => {});
    return task;
  }
  async function unload() {
    await loadQueue;
    await generationQueue;
    await loadQueue;
    if (engine) { await engine.unload(); engine = null; activeModel = ''; }
  }
  async function storageEstimate() {
    try { return await navigator.storage?.estimate?.() || null; } catch (_) { return null; }
  }
  window.DREAMSCAPE_LOCAL_AI = { supportedModels, capability, load, generate, unload, storageEstimate,
    get activeModel() { return activeModel; }, get isLoaded() { return !!engine; }, get runtimeSource() { return runtimeSource; } };
})();
