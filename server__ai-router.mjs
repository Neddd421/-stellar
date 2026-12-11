/** Bounded hybrid provider routing with explicit, safe failover rules. */
import { PROVIDERS, ProviderError, callOpenAI, callAnthropic, callGemini } from './server__ai-providers.mjs';

function splitList(value, fallback) {
  const items = String(value ?? fallback).split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  return [...new Set(items.filter(x => PROVIDERS.includes(x)))];
}

function providerConfig(env) {
  return {
    openai: { apiKey: env.OPENAI_API_KEY || '', models: { stella: env.OPENAI_STELLA_MODEL || env.OPENAI_MODEL || '', dreamscape: env.OPENAI_DREAMSCAPE_MODEL || env.OPENAI_MODEL || '' } },
    anthropic: { apiKey: env.ANTHROPIC_API_KEY || '', models: { stella: env.ANTHROPIC_STELLA_MODEL || env.ANTHROPIC_MODEL || '', dreamscape: env.ANTHROPIC_DREAMSCAPE_MODEL || env.ANTHROPIC_MODEL || '' } },
    gemini: { apiKey: env.GEMINI_API_KEY || '', models: { stella: env.GEMINI_STELLA_MODEL || env.GEMINI_MODEL || '', dreamscape: env.GEMINI_DREAMSCAPE_MODEL || env.GEMINI_MODEL || '' } }
  };
}

function selectedProvider(value, fallback) {
  const name = String(value || fallback).toLowerCase();
  return PROVIDERS.includes(name) ? name : fallback;
}

export function createAIService({ env = process.env, fetchImpl = fetch, logger = null } = {}) {
  const timeoutMs = Math.max(1000, Math.min(120000, Number(env.AI_TIMEOUT_MS) || 45000));
  const requestBudgetMs = Math.max(5000, Math.min(180000, Number(env.AI_TOTAL_TIMEOUT_MS) || 90000));
  const defaultProvider = selectedProvider(env.AI_DEFAULT_PROVIDER, 'openai');
  const taskDefaults = {
    stella: selectedProvider(env.STELLA_DEFAULT_PROVIDER, defaultProvider),
    dreamscape: selectedProvider(env.DREAMSCAPE_DEFAULT_PROVIDER, defaultProvider)
  };
  const fallbackProviders = splitList(env.AI_FALLBACK_PROVIDERS, 'anthropic,gemini');
  const fallbacksByTask = {
    stella: splitList(env.STELLA_FALLBACK_PROVIDERS, fallbackProviders.join(',')),
    dreamscape: splitList(env.DREAMSCAPE_FALLBACK_PROVIDERS, fallbackProviders.join(','))
  };
  const configs = providerConfig(env);

  function status() {
    return {
      status: 'ok',
      requestBudgetMs,
      providerTimeoutMs: timeoutMs,
      defaultProvider,
      taskDefaults,
      fallbackProviders,
      fallbacksByTask,
      providers: Object.fromEntries(PROVIDERS.map(name => [name, {
        configured: Boolean(configs[name].apiKey && Object.values(configs[name].models).some(Boolean)),
        tasks: Object.fromEntries(['stella', 'dreamscape'].map(task => [task, {
          configured: Boolean(configs[name].apiKey && configs[name].models[task]),
          model: configs[name].models[task] || null
        }]))
      }]))
    };
  }

  async function generate(input = {}) {
    const task = ['stella', 'dreamscape'].includes(input.task) ? input.task : 'stella';
    const requested = selectedProvider(input.provider, taskDefaults[task]);
    if (!PROVIDERS.includes(requested)) {
      throw new ProviderError('Unsupported provider selection.', { code: 'INVALID_PROVIDER' });
    }
    const allowFallback = input.allowFallback !== false && String(env.AI_ALLOW_FALLBACK ?? 'true').toLowerCase() !== 'false';
    const taskFallbacks = fallbacksByTask[task];
    const order = [...new Set([requested, ...(allowFallback ? taskFallbacks : [])])];
    const candidates = [];
    const attempts = [];

    for (const name of order) {
      const config = configs[name];
      const model = config.models[task];
      if (!config.apiKey || !model) {
        attempts.push({ provider: name, status: 'not_configured' });
        continue;
      }
      candidates.push({ name, apiKey: config.apiKey, model });
    }
    if (!candidates.length) {
      const error = new ProviderError(`No cloud AI provider is configured for ${task}. Add a provider key and task model to the server .env file.`, {
        code: 'NO_PROVIDER_CONFIGURED', retryable: false
      });
      error.attempts = attempts;
      throw error;
    }

    const maxTokens = Math.max(64, Math.min(8192, Number(input.maxTokens) || 3000));
    const json = input.json === true;
    const common = {
      system: typeof input.system === 'string' ? input.system.slice(0, 16000) : '',
      prompt: input.prompt,
      json,
      jsonSchema: input.jsonSchema,
      maxTokens,
      timeoutMs,
      signal: input.signal,
      fetchImpl
    };

    let lastError = null;
    const deadline = Date.now() + requestBudgetMs;
    for (let i = 0; i < candidates.length; i++) {
      if (input.signal?.aborted) { lastError = new ProviderError('Request cancelled by the client.', { code: 'CANCELLED', retryable: false }); break; }
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) { lastError = new ProviderError('AI request time budget exceeded.', { code: 'TOTAL_TIMEOUT', retryable: false }); break; }
      const candidate = candidates[i];
      const started = Date.now();
      try {
        let text;
        const callOptions = { ...common, ...candidate, timeoutMs: Math.min(timeoutMs, remainingMs) };
        if (candidate.name === 'openai') text = await callOpenAI(callOptions);
        else if (candidate.name === 'anthropic') text = await callAnthropic({ ...callOptions, apiVersion: env.ANTHROPIC_API_VERSION || '2023-06-01' });
        else text = await callGemini(callOptions);
        attempts.push({ provider: candidate.name, status: 'success', durationMs: Date.now() - started });
        logger?.({ requestId: input.requestId, task, provider: candidate.name, model: candidate.model, status: 'success', durationMs: Date.now() - started, fallbackUsed: candidate.name !== requested });
        return {
          text,
          provider: candidate.name,
          model: candidate.model,
          task,
          requestedProvider: requested,
          fallbackUsed: candidate.name !== requested,
          attempts
        };
      } catch (error) {
        const normalized = error instanceof ProviderError ? error : new ProviderError('Unexpected provider failure.', {
          provider: candidate.name, code: 'PROVIDER_ERROR', retryable: false
        });
        lastError = normalized;
        attempts.push({ provider: candidate.name, status: 'failed', code: normalized.code, httpStatus: normalized.status || undefined, durationMs: Date.now() - started });
        logger?.({ requestId: input.requestId, task, provider: candidate.name, model: candidate.model, status: 'failed', code: normalized.code, httpStatus: normalized.status || undefined, durationMs: Date.now() - started });
        // Retry only transient network/server/rate-limit failures. Never cascade after auth or bad input.
        if (input.signal?.aborted || !allowFallback || !normalized.retryable || Date.now() >= deadline) break;
      }
    }

    const error = lastError || new ProviderError('No eligible cloud provider was available.', { code: 'NO_PROVIDER_AVAILABLE' });
    error.attempts = attempts;
    throw error;
  }

  return { generate, status };
}
