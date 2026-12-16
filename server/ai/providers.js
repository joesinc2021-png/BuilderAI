/**
 * Modular AI provider layer.
 * Supports OpenAI-compatible APIs, Anthropic and Google Gemini, either through
 * BuilderAI's platform configuration or a user's own encrypted key (BYOK).
 */

export class AiError extends Error {
  constructor(message, { status = 502, code = 'ai_error', provider = '' } = {}) {
    super(message);
    this.name = 'AiError';
    this.status = status;
    this.code = code;
    this.provider = provider;
  }
}

export const APP_PROVIDERS = {
  openai: {
    id: 'openai',
    label: 'OpenAI',
    style: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    keyHint: 'sk-...',
    consoleUrl: 'https://platform.openai.com/api-keys',
    suggestedModels: ['gpt-4.1-mini', 'gpt-4.1', 'gpt-5-mini', 'o4-mini'],
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic',
    style: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    keyHint: 'sk-ant-...',
    consoleUrl: 'https://console.anthropic.com/settings/keys',
    suggestedModels: ['claude-sonnet-4-5', 'claude-haiku-4-5', 'claude-opus-4-1'],
  },
  google: {
    id: 'google',
    label: 'Google Gemini',
    style: 'google',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    keyHint: 'AIza...',
    consoleUrl: 'https://aistudio.google.com/app/apikey',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    style: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    keyHint: 'sk-or-...',
    consoleUrl: 'https://openrouter.ai/keys',
    suggestedModels: ['openai/gpt-4.1-mini', 'anthropic/claude-sonnet-4-5', 'google/gemini-2.5-flash'],
  },
  groq: {
    id: 'groq',
    label: 'Groq',
    style: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    keyHint: 'gsk_...',
    consoleUrl: 'https://console.groq.com/keys',
    suggestedModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
  },
  custom: {
    id: 'custom',
    label: 'Custom (OpenAI-compatible)',
    style: 'openai',
    baseUrl: '',
    keyHint: 'your-api-key',
    consoleUrl: '',
    suggestedModels: [],
    requiresBaseUrl: true,
  },
};

export function providerCatalog() {
  return Object.values(APP_PROVIDERS).map((p) => ({
    id: p.id,
    label: p.label,
    style: p.style,
    baseUrl: p.baseUrl,
    keyHint: p.keyHint,
    consoleUrl: p.consoleUrl,
    suggestedModels: p.suggestedModels,
    requiresBaseUrl: Boolean(p.requiresBaseUrl),
  }));
}

export function normalizeBaseUrl(baseUrl, provider) {
  const def = APP_PROVIDERS[provider];
  const raw = String(baseUrl || (def && def.baseUrl) || '').trim();
  if (!raw) throw new AiError('A base URL is required for this provider.', { status: 400, code: 'bad_request' });
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new AiError('The base URL is not a valid URL.', { status: 400, code: 'bad_request' });
  }
  const isLocal = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocal)) {
    throw new AiError('The base URL must use HTTPS.', { status: 400, code: 'bad_request' });
  }
  return url.toString().replace(/\/+$/, '');
}

async function httpJson(url, { method = 'GET', headers = {}, body, timeoutMs = 60000, provider = '', signal } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    const res = await fetch(url, {
      method,
      headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch { /* non-JSON body */ }
    if (!res.ok) {
      const detail =
        (json && (json.error?.message || json.message || json.error?.status)) ||
        text?.slice(0, 300) ||
        `Request failed with status ${res.status}`;
      throw new AiError(cleanProviderError(String(detail)), {
        status: res.status === 401 || res.status === 403 ? 401 : res.status === 429 ? 429 : 502,
        code: res.status === 401 || res.status === 403 ? 'invalid_key' : res.status === 429 ? 'rate_limited' : 'provider_error',
        provider,
      });
    }
    return json;
  } catch (err) {
    if (err instanceof AiError) throw err;
    if (err.name === 'AbortError') {
      if (signal?.aborted) {
        throw new AiError('Generation cancelled.', { status: 499, code: 'cancelled', provider });
      }
      throw new AiError('The AI provider did not respond in time. Try again or pick a faster model.', {
        status: 504,
        code: 'timeout',
        provider,
      });
    }
    throw new AiError(
      `Could not reach the AI provider (${err.message}). Check the base URL and network access.`,
      { status: 502, code: 'network', provider },
    );
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

function cleanProviderError(message) {
  // Keep provider messages useful but strip anything that could echo a key.
  return message.replace(/\b(sk-[A-Za-z0-9_-]{8,}|AIza[A-Za-z0-9_-]{10,}|gsk_[A-Za-z0-9_-]{8,})/g, '[redacted]');
}

export function authHeaders(provider, apiKey, baseUrl) {
  const def = APP_PROVIDERS[provider];
  if (!def) throw new AiError('Unknown AI provider.', { status: 400, code: 'bad_request' });
  if (!apiKey) throw new AiError('An API key is required for this provider.', { status: 400, code: 'missing_key' });
  if (provider === 'anthropic') {
    return { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' };
  }
  if (provider === 'google') {
    return { 'x-goog-api-key': apiKey };
  }
  const headers = { Authorization: `Bearer ${apiKey}` };
  if (provider === 'openrouter' || /openrouter/i.test(baseUrl || '')) {
    headers['HTTP-Referer'] = 'https://builderai.app';
    headers['X-Title'] = 'BuilderAI';
  }
  return headers;
}

export async function listModels({ provider, apiKey, baseUrl }) {
  const def = APP_PROVIDERS[provider];
  if (!def) throw new AiError('Unknown AI provider.', { status: 400, code: 'bad_request' });
  if (!apiKey) throw new AiError('Enter an API key first.', { status: 400, code: 'missing_key' });
  const base = normalizeBaseUrl(baseUrl, provider);
  const headers = authHeaders(provider, apiKey, base);
  let models = [];
  if (def.style === 'google') {
    const json = await httpJson(`${base}/models?pageSize=100`, { headers, provider, timeoutMs: 25000 });
    models = (json?.models || [])
      .filter((m) => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => String(m.name || '').replace(/^models\//, ''))
      .filter(Boolean);
  } else {
    const json = await httpJson(`${base.replace(/\/v1$/, '')}${def.style === 'anthropic' ? '/v1' : ''}/models?limit=100`.replace(/\/models\?limit=100$/, '/models'), {
      headers,
      provider,
      timeoutMs: 25000,
    });
    models = (json?.data || json?.models || [])
      .map((m) => m.id || m.name || '')
      .filter(Boolean)
      .slice(0, 200);
  }
  return models;
}

function extractOpenAiText(json) {
  const choice = json?.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('');
  }
  return '';
}

function extractAnthropicText(json) {
  const blocks = json?.content;
  if (Array.isArray(blocks)) {
    return blocks.map((b) => (b?.type === 'text' ? b.text : '')).join('');
  }
  return typeof json?.completion === 'string' ? json.completion : '';
}

function extractGoogleText(json) {
  const parts = json?.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) return parts.map((p) => p?.text || '').join('');
  return '';
}

/**
 * Single chat completion call across all supported provider styles.
 */
export async function chatComplete({
  provider,
  apiKey,
  model,
  baseUrl,
  system,
  messages,
  maxTokens = 12000,
  temperature = 0.5,
  timeoutMs = 180000,
  signal,
}) {
  const def = APP_PROVIDERS[provider];
  if (!def) throw new AiError('Unknown AI provider.', { status: 400, code: 'bad_request' });
  if (!apiKey) throw new AiError('No API key available for this provider.', { status: 400, code: 'missing_key' });
  if (!model) throw new AiError('No model selected for this provider.', { status: 400, code: 'missing_model' });
  const base = normalizeBaseUrl(baseUrl, provider);
  const headers = authHeaders(provider, apiKey, base);

  if (def.style === 'anthropic') {
    const json = await httpJson(`${base}/messages`, {
      method: 'POST',
      headers,
      provider,
      timeoutMs,
      signal,
      body: {
        model,
        max_tokens: Math.min(maxTokens, 16000),
        temperature,
        system,
        messages: messages.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
      },
    });
    return { text: extractAnthropicText(json), model: json?.model || model, usage: json?.usage || null };
  }

  if (def.style === 'google') {
    const json = await httpJson(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers,
      provider,
      timeoutMs,
      signal,
      body: {
        system_instruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          temperature,
          maxOutputTokens: Math.min(maxTokens, 32000),
          responseMimeType: 'application/json',
        },
      },
    });
    return { text: extractGoogleText(json), model, usage: json?.usageMetadata || null };
  }

  // OpenAI-compatible chat completions
  const body = {
    model,
    messages: [{ role: 'system', content: system }, ...messages.map((m) => ({ role: m.role, content: m.content }))],
    temperature,
    max_tokens: maxTokens,
  };
  let json;
  try {
    json = await httpJson(`${base}/chat/completions`, { method: 'POST', headers, provider, timeoutMs, signal, body });
  } catch (err) {
    // Some newer models reject temperature / max_tokens. Retry once with a minimal body.
    if (err instanceof AiError && err.code === 'provider_error' && /temperature|max_tokens|max_completion_tokens|unsupported/i.test(err.message)) {
      json = await httpJson(`${base}/chat/completions`, {
        method: 'POST',
        headers,
        provider,
        timeoutMs,
        signal,
        body: { model, messages: [{ role: 'system', content: system }, ...messages.map((m) => ({ role: m.role, content: m.content }))] },
      });
    } else {
      throw err;
    }
  }
  const text = extractOpenAiText(json);
  if (!text) {
    throw new AiError('The AI provider returned an empty response.', { status: 502, code: 'empty_response', provider });
  }
  return { text, model: json?.model || model, usage: json?.usage || null };
}

/**
 * Verify credentials/model without generating a project.
 */
export async function testConnection({ provider, apiKey, model, baseUrl }) {
  const def = APP_PROVIDERS[provider];
  if (!def) throw new AiError('Unknown AI provider.', { status: 400, code: 'bad_request' });
  if (!apiKey) throw new AiError('Enter an API key first.', { status: 400, code: 'missing_key' });

  let models = [];
  let modelsError = null;
  try {
    models = await listModels({ provider, apiKey, baseUrl });
  } catch (err) {
    modelsError = err;
    if (err instanceof AiError && (err.code === 'invalid_key' || err.code === 'network')) throw err;
  }

  const chosen = model || models[0] || def.suggestedModels[0];
  if (!chosen) {
    if (modelsError) throw modelsError;
    throw new AiError('Enter a model name to test this connection.', { status: 400, code: 'missing_model' });
  }

  const started = Date.now();
  const result = await chatComplete({
    provider,
    apiKey,
    model: chosen,
    baseUrl,
    system: 'You are a connection test. Reply with the single word: ready',
    messages: [{ role: 'user', content: 'Connection test. Reply with: ready' }],
    maxTokens: 32,
    temperature: 0,
    timeoutMs: 45000,
  });
  return {
    ok: true,
    model: chosen,
    latencyMs: Date.now() - started,
    models,
    reply: String(result.text || '').trim().slice(0, 80),
  };
}
