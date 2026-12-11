/** DREAMSCAPE + Stella shared on-device runtime.
 * Offline-first: use a same-origin WebLLM bundle. Remote runtime loading is opt-in.
 * Model weights must already be cached by WebLLM or be hosted in the configured
 * same-origin model cache; this file never silently uploads prompts to a service.
 *
 * Phase 2: Model Manager API, diagnostics, generation metrics, abort support.
 */
(() => {
  'use strict';
  const LOCAL_PACKAGE_URL = './vendor/web-llm/index.js';
  const PACKAGE_URL = 'https://esm.sh/@mlc-ai/web-llm@0.2.87';
  const MODELS = {
    'Qwen3-1.7B-q4f16_1-MLC': {
      label: 'Qwen3 1.7B · сбалансированная',
      tier: 'balanced',
      approxParams: '1.7B',
      recommendedRamGb: 4,
      contextHint: 4096
    },
    'Qwen3-0.6B-q4f16_1-MLC': {
      label: 'Qwen3 0.6B · облегчённая',
      tier: 'light',
      approxParams: '0.6B',
      recommendedRamGb: 2,
      contextHint: 4096
    }
  };
  let modulePromise = null;
  let engine = null;
  let activeModel = '';
  let loading = null;
  let loadQueue = Promise.resolve();
  let generationQueue = Promise.resolve();
  let runtimeSource = 'не загружен';
  let lastLoadProgress = null;
  let lastGenerationMeta = null;
  let abortController = null;
  let cancelled = false;

  function settings() {
    return window.S?.store?.data?.()?.settings || {};
  }

  function supportedModels() {
    return Object.keys(MODELS).map(id => ({ id, ...MODELS[id] }));
  }

  function capability() {
    const gpu = !!navigator.gpu;
    const secure = !!window.isSecureContext;
    return {
      webgpu: gpu,
      secure,
      userAgent: navigator.userAgent,
      storage: !!navigator.storage?.estimate,
      localRuntimeConfigured: true,
      remoteRuntimeAllowed: settings().dreamscapeAllowRemoteRuntime === true,
      runtimeSource,
      loaded: !!engine,
      activeModel,
      lastLoadProgress,
      lastGenerationMeta,
      models: supportedModels()
    };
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
          throw new Error(
            'Локальный WebLLM runtime не найден (' + LOCAL_PACKAGE_URL +
            '). Добавь vendor bundle для автономной установки или явно разреши загрузку runtime из сети. Сетевой fallback выключен по умолчанию.'
          );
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
    try {
      return await modulePromise;
    } catch (error) {
      modulePromise = null;
      throw error;
    }
  }

  function load(modelId, onProgress) {
    modelId = MODELS[modelId] ? modelId : 'Qwen3-1.7B-q4f16_1-MLC';
    const requestedModel = modelId;
    const task = loadQueue.then(async () => {
      if (!navigator.gpu) {
        throw new Error('WebGPU недоступен. Нужен совместимый браузер и GPU.');
      }
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) {
        throw new Error('Браузер не смог получить GPU-адаптер.');
      }
      if (engine && activeModel === requestedModel) return engine;
      if (engine) {
        try { await engine.unload(); } catch (_) {}
        engine = null;
        activeModel = '';
      }
      const webllm = await getModule();
      if (typeof webllm.CreateMLCEngine !== 'function') {
        throw new Error('В выбранном WebLLM runtime отсутствует CreateMLCEngine.');
      }
      const next = await webllm.CreateMLCEngine(requestedModel, {
        initProgressCallback: report => {
          lastLoadProgress = report;
          if (typeof onProgress === 'function') onProgress(report);
        },
        logLevel: 'WARN'
      });
      engine = next;
      activeModel = requestedModel;
      return engine;
    });
    loading = task;
    loadQueue = task.catch(() => {});
    return task.finally(() => {
      if (loading === task) loading = null;
    });
  }

  function stopGeneration() {
    cancelled = true;
    if (abortController) {
      try { abortController.abort(); } catch (_) {}
      abortController = null;
    }
    // Best-effort: WebLLM may ignore AbortSignal; cancelled flag is checked around awaits.
  }

  async function generate({
    model,
    system,
    prompt,
    onProgress,
    onToken,
    temperature = 0.15,
    maxTokens = 3000,
    json = true
  } = {}) {
    const task = generationQueue.then(async () => {
      const started = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      abortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
      cancelled = false;
      const llm = await load(model, onProgress);
      if (cancelled) throw new Error('Генерация остановлена пользователем.');
      const messages = [];
      if (system) messages.push({ role: 'system', content: String(system).slice(0, 16000) });
      messages.push({
        role: 'user',
        content: typeof prompt === 'string' ? prompt : JSON.stringify(prompt ?? '')
      });
      const options = {
        messages,
        temperature: Number.isFinite(temperature) ? Math.max(0, Math.min(1, temperature)) : 0.15,
        max_tokens: Math.max(64, Math.min(6000, Number(maxTokens) || 3000))
      };
      if (json) options.response_format = { type: 'json_object' };
      const result = await llm.chat.completions.create(options);
      if (cancelled) throw new Error('Генерация остановлена пользователем.');
      const content = result?.choices?.[0]?.message?.content;
      if (!content || !String(content).trim()) {
        throw new Error('Локальная модель вернула пустой ответ.');
      }
      if (typeof onToken === 'function') onToken(content);
      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const elapsedMs = Math.round(now - started);
      const tokenApprox = Math.max(1, Math.round(String(content).length / 4));
      lastGenerationMeta = {
        model: activeModel || model,
        elapsedMs,
        tokenApprox,
        chars: String(content).length,
        at: new Date().toISOString()
      };
      return content;
    });
    generationQueue = task.catch(() => {});
    return task.finally(() => {
      abortController = null;
    });
  }

  async function unload() {
    await loadQueue;
    await generationQueue;
    await loadQueue;
    stopGeneration();
    if (engine) {
      try { await engine.unload(); } catch (_) {}
      engine = null;
      activeModel = '';
    }
    lastLoadProgress = null;
  }

  async function storageEstimate() {
    try {
      return await navigator.storage?.estimate?.() || null;
    } catch (_) {
      return null;
    }
  }

  async function diagnostics() {
    const cap = capability();
    const storage = await storageEstimate();
    let adapterInfo = null;
    try {
      if (navigator.gpu) {
        const adapter = await navigator.gpu.requestAdapter();
        if (adapter) {
          adapterInfo = {
            features: adapter.features ? [...adapter.features] : [],
            limits: adapter.limits ? {
              maxBufferSize: adapter.limits.maxBufferSize,
              maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize
            } : null
          };
        }
      }
    } catch (e) {
      adapterInfo = { error: String(e.message || e) };
    }
    return {
      ...cap,
      storage,
      adapterInfo,
      memoryHint: typeof performance !== 'undefined' && performance.memory
        ? {
            jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
            totalJSHeapSize: performance.memory.totalJSHeapSize,
            usedJSHeapSize: performance.memory.usedJSHeapSize
          }
        : null
    };
  }

  window.DREAMSCAPE_LOCAL_AI = {
    supportedModels,
    capability,
    load,
    generate,
    unload,
    stopGeneration,
    storageEstimate,
    diagnostics,
    get activeModel() { return activeModel; },
    get isLoaded() { return !!engine; },
    get runtimeSource() { return runtimeSource; },
    get lastGenerationMeta() { return lastGenerationMeta; },
    get lastLoadProgress() { return lastLoadProgress; }
  };
})();
