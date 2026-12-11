/** Provider-specific HTTP adapters. Secrets stay in the Node.js process. */

export const PROVIDERS = Object.freeze(['openai', 'anthropic', 'gemini']);

export class ProviderError extends Error {
  constructor(message, { provider, status = 0, code = 'PROVIDER_ERROR', retryable = false } = {}) {
    super(message);
    this.name = 'ProviderError';
    this.provider = provider || 'unknown';
    this.status = status;
    this.code = code;
    this.retryable = Boolean(retryable);
  }
}

function promptText(value) {
  if (typeof value === 'string') return value;
  try { return JSON.stringify(value ?? ''); }
  catch { throw new ProviderError('Prompt is not serializable.', { code: 'INVALID_PROMPT' }); }
}

function safeStatusMessage(status) {
  if (status === 401 || status === 403) return 'Provider authentication or permission failed.';
  if (status === 408) return 'Provider request timed out.';
  if (status === 429) return 'Provider rate limit or quota was reached.';
  if (status >= 500) return 'Provider service is temporarily unavailable.';
  if (status >= 400) return 'Provider rejected the request.';
  return 'Provider returned an unexpected response.';
}

async function requestJSON(fetchImpl, url, init, { provider, timeoutMs = 45000, signal: parentSignal } = {}) {
  if (parentSignal?.aborted) throw new ProviderError('Request cancelled by the client.', { provider, code: 'CANCELLED', retryable: false });
  const controller = new AbortController();
  const abortFromParent = () => controller.abort(parentSignal?.reason);
  parentSignal?.addEventListener('abort', abortFromParent, { once: true });
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  let raw = '';
  try {
    response = await fetchImpl(url, { ...init, signal: controller.signal });
    raw = await response.text();
  } catch (error) {
    const cancelled = Boolean(parentSignal?.aborted);
    const aborted = error?.name === 'AbortError' || controller.signal.aborted;
    throw new ProviderError(cancelled ? 'Request cancelled by the client.' : aborted ? 'Provider request timed out.' : 'Could not reach provider.', {
      provider,
      code: cancelled ? 'CANCELLED' : aborted ? 'TIMEOUT' : 'NETWORK_ERROR',
      retryable: !cancelled
    });
  } finally {
    clearTimeout(timeout);
    parentSignal?.removeEventListener('abort', abortFromParent);
  }
  let data = null;
  if (raw) {
    try { data = JSON.parse(raw); } catch { data = null; }
  }
  if (!response.ok) {
    const status = Number(response.status) || 0;
    const retryable = status === 408 || status === 429 || status >= 500;
    const code = status === 401 || status === 403 ? 'AUTH_ERROR'
      : status === 429 ? 'RATE_LIMIT'
      : status === 408 ? 'TIMEOUT'
      : status >= 500 ? 'SERVER_ERROR' : 'REQUEST_REJECTED';
    throw new ProviderError(safeStatusMessage(status), { provider, status, code, retryable });
  }
  if (!data || typeof data !== 'object') {
    throw new ProviderError('Provider returned invalid JSON.', { provider, code: 'INVALID_RESPONSE', retryable: false });
  }
  return data;
}

function extractOpenAIText(data) {
  if (typeof data.output_text === 'string' && data.output_text.trim()) return data.output_text;
  const chunks = [];
  for (const item of data.output || []) {
    if (item?.type !== 'message') continue;
    for (const part of item.content || []) {
      if ((part?.type === 'output_text' || part?.type === 'text') && typeof part.text === 'string') chunks.push(part.text);
    }
  }
  return chunks.join('\n').trim();
}

export async function callOpenAI({ apiKey, model, system, prompt, json = false, maxTokens = 3000, timeoutMs, signal, fetchImpl = fetch }) {
  const text = promptText(prompt);
  const body = {
    model,
    instructions: system || undefined,
    input: text,
    max_output_tokens: maxTokens,
    store: false
  };
  if (json) body.text = { format: { type: 'json_object' } };
  const data = await requestJSON(fetchImpl, 'https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body)
  }, { provider: 'openai', timeoutMs, signal });
  const output = extractOpenAIText(data);
  if (!output) throw new ProviderError('OpenAI returned no text output.', { provider: 'openai', code: 'EMPTY_OUTPUT' });
  return output;
}

export async function callAnthropic({ apiKey, model, system, prompt, maxTokens = 3000, timeoutMs, signal, apiVersion = '2023-06-01', fetchImpl = fetch }) {
  const data = await requestJSON(fetchImpl, 'https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': apiVersion
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      ...(system ? { system } : {}),
      messages: [{ role: 'user', content: promptText(prompt) }]
    })
  }, { provider: 'anthropic', timeoutMs, signal });
  const output = (data.content || []).filter(part => part?.type === 'text' && typeof part.text === 'string').map(part => part.text).join('\n').trim();
  if (!output) throw new ProviderError('Anthropic returned no text output.', { provider: 'anthropic', code: 'EMPTY_OUTPUT' });
  return output;
}

export async function callGemini({ apiKey, model, system, prompt, json = false, jsonSchema, maxTokens = 3000, timeoutMs, signal, fetchImpl = fetch }) {
  const modelPath = encodeURIComponent(String(model).replace(/^models\//, ''));
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelPath}:generateContent`;
  const generationConfig = { maxOutputTokens: maxTokens };
  if (json) generationConfig.responseMimeType = 'application/json';
  if (json && jsonSchema && typeof jsonSchema === 'object') generationConfig.responseJsonSchema = jsonSchema;
  const data = await requestJSON(fetchImpl, url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      contents: [{ role: 'user', parts: [{ text: promptText(prompt) }] }],
      generationConfig
    })
  }, { provider: 'gemini', timeoutMs, signal });
  const output = (data.candidates?.[0]?.content?.parts || []).map(part => part?.text || '').join('').trim();
  if (!output) {
    const reason = data.promptFeedback?.blockReason || data.candidates?.[0]?.finishReason;
    throw new ProviderError(reason ? `Gemini returned no text output (${String(reason)}).` : 'Gemini returned no text output.', {
      provider: 'gemini', code: 'EMPTY_OUTPUT'
    });
  }
  return output;
}
