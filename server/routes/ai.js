import express from 'express';
import { data, persist } from '../store.js';
import { requireAuth, rateLimitCheck } from '../auth.js';
import { encryptSecret, decryptSecret, maskKey } from '../secrets.js';
import { AiError, APP_PROVIDERS, providerCatalog, listModels, testConnection, normalizeBaseUrl } from '../ai/providers.js';
import { engineSummary, platformAiAvailable, checkAiQuota } from '../ai/engine.js';

const router = express.Router();

function aiErrorStatus(err) {
  return err instanceof AiError ? err.status || 502 : 500;
}

function errorPayload(err) {
  if (err instanceof AiError) return { error: err.message, code: err.code };
  return { error: err.message || 'Unexpected error contacting the AI provider.' };
}

export function maskedAiConfig(user) {
  const cfg = user.aiConfig;
  if (!cfg || !cfg.provider || !cfg.encryptedKey) return { connected: false };
  const def = APP_PROVIDERS[cfg.provider];
  const key = decryptSecret(cfg.encryptedKey);
  if (!def) {
    return {
      connected: false,
      needsReentry: true,
      provider: cfg.provider,
      providerLabel: cfg.label || cfg.provider,
      error: 'Your saved AI provider is no longer supported. Choose a provider again.',
    };
  }
  if (!key) {
    return {
      connected: false,
      needsReentry: true,
      provider: cfg.provider,
      providerLabel: cfg.label || def.label,
      model: cfg.model || '',
      error: 'Your saved API key could not be decrypted on this server. Re-enter your key to reconnect.',
    };
  }
  return {
    connected: true,
    provider: cfg.provider,
    providerLabel: cfg.label || def?.label || cfg.provider,
    model: cfg.model || '',
    baseUrl: cfg.baseUrl || def?.baseUrl || '',
    keyMasked: maskKey(key),
    connectedAt: cfg.connectedAt || null,
  };
}

router.get('/status', requireAuth, (req, res) => {
  const quotaNote = checkAiQuota(req.user);
  res.json({
    engine: engineSummary(req.user),
    providers: providerCatalog(),
    config: maskedAiConfig(req.user),
    platformAvailable: platformAiAvailable(),
    quotaReached: !quotaNote.ok,
    // Platform mode deliberately exposes no credit counter; only a limit notice.
  });
});

function resolveTestCredentials(req) {
  const { provider, apiKey, model, baseUrl, useSaved } = req.body || {};
  if (!provider || !APP_PROVIDERS[provider]) {
    throw new AiError('Choose a supported AI provider.', { status: 400, code: 'bad_provider' });
  }
  let key = String(apiKey || '').trim();
  let resolvedBaseUrl = baseUrl ? normalizeBaseUrl(baseUrl, provider) : undefined;
  if (!key && useSaved) {
    const cfg = req.user.aiConfig;
    if (!cfg || cfg.provider !== provider) {
      throw new AiError('No saved key for this provider. Enter an API key.', { status: 400, code: 'missing_key' });
    }
    key = decryptSecret(cfg.encryptedKey);
    if (!key) throw new AiError('The saved key could not be decrypted. Re-enter your API key.', { status: 400, code: 'missing_key' });
    resolvedBaseUrl = resolvedBaseUrl || cfg.baseUrl;
  }
  if (!key) throw new AiError('Enter an API key to test this provider.', { status: 400, code: 'missing_key' });
  return { provider, apiKey: key, model: model ? String(model).trim() : '', baseUrl: resolvedBaseUrl };
}

router.post('/test', requireAuth, async (req, res) => {
  if (!rateLimitCheck(`ai-test:${req.user.id}`, 20, 10 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many connection tests. Please wait a moment.' });
  }
  try {
    const creds = resolveTestCredentials(req);
    const result = await testConnection(creds);
    res.json({
      ok: true,
      model: result.model,
      latencyMs: result.latencyMs,
      models: result.models,
      reply: result.reply,
    });
  } catch (err) {
    res.status(aiErrorStatus(err)).json(errorPayload(err));
  }
});

router.post('/models', requireAuth, async (req, res) => {
  if (!rateLimitCheck(`ai-models:${req.user.id}`, 30, 10 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many model lookups. Please wait a moment.' });
  }
  try {
    const { provider, apiKey, baseUrl, useSaved } = req.body || {};
    if (!provider || !APP_PROVIDERS[provider]) {
      throw new AiError('Choose a supported AI provider.', { status: 400, code: 'bad_provider' });
    }
    let key = String(apiKey || '').trim();
    let resolvedBaseUrl = baseUrl ? normalizeBaseUrl(baseUrl, provider) : undefined;
    if (!key && useSaved) {
      const cfg = req.user.aiConfig;
      if (cfg && cfg.provider === provider) {
        key = decryptSecret(cfg.encryptedKey);
        resolvedBaseUrl = resolvedBaseUrl || cfg.baseUrl;
      }
    }
    if (!key) {
      // Without a key we can still suggest known models.
      return res.json({ models: APP_PROVIDERS[provider].suggestedModels || [] });
    }
    const models = await listModels({ provider, apiKey: key, baseUrl: resolvedBaseUrl });
    res.json({ models });
  } catch (err) {
    res.status(aiErrorStatus(err)).json(errorPayload(err));
  }
});

router.post('/connect', requireAuth, async (req, res) => {
  if (!rateLimitCheck(`ai-connect:${req.user.id}`, 20, 10 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many attempts. Please wait a moment.' });
  }
  try {
    const { provider, apiKey, model, baseUrl } = req.body || {};
    if (!provider || !APP_PROVIDERS[provider]) {
      throw new AiError('Choose a supported AI provider.', { status: 400, code: 'bad_provider' });
    }
    const key = String(apiKey || '').trim();
    if (!key) throw new AiError('Enter your API key.', { status: 400, code: 'missing_key' });
    if (key.length > 400) throw new AiError('That API key looks too long.', { status: 400, code: 'bad_key' });
    const def = APP_PROVIDERS[provider];
    let resolvedBaseUrl = def.baseUrl;
    if (baseUrl || def.requiresBaseUrl) {
      resolvedBaseUrl = normalizeBaseUrl(baseUrl, provider);
    }
    const chosenModel = String(model || '').trim() || def.suggestedModels[0] || '';

    // Verify before storing — never save a key that doesn't work.
    const test = await testConnection({ provider, apiKey: key, model: chosenModel, baseUrl: resolvedBaseUrl });

    req.user.aiConfig = {
      provider,
      model: test.model || chosenModel,
      baseUrl: resolvedBaseUrl,
      encryptedKey: encryptSecret(key),
      label: def.label,
      connectedAt: Date.now(),
    };
    persist();
    res.json({
      ok: true,
      config: maskedAiConfig(req.user),
      engine: engineSummary(req.user),
      verifiedModel: test.model,
    });
  } catch (err) {
    res.status(aiErrorStatus(err)).json(errorPayload(err));
  }
});

router.post('/disconnect', requireAuth, (req, res) => {
  req.user.aiConfig = null;
  persist();
  res.json({ ok: true, config: maskedAiConfig(req.user), engine: engineSummary(req.user) });
});

export default router;
