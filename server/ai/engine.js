import { data, newId, persist } from '../store.js';
import { decryptSecret } from '../secrets.js';
import { AiError, APP_PROVIDERS, chatComplete } from './providers.js';
import {
  planSystem,
  planUser,
  codeSystem,
  structureUser,
  logicUser,
  repairUser,
  editSystem,
  editUser,
  summarizeStructure,
  TYPE_LABELS,
} from './prompts.js';
import { normalizeFiles, validateFiles, mergeFiles, applyPatch, checkJsSyntax } from './validate.js';
import { localGenerate, localEdit } from './local.js';

export const AI_MODES = ['platform', 'byok', 'local'];

// ------------------------------------------------------------------ configuration

function platformConfig() {
  const env = process.env;
  const explicit = String(env.BUILDERAI_AI_PROVIDER || '').trim().toLowerCase();
  const explicitKey = env.BUILDERAI_AI_API_KEY || env.BUILDERAI_AI_KEY;
  const envKeys = {
    openai: env.OPENAI_API_KEY,
    anthropic: env.ANTHROPIC_API_KEY,
    google: env.GEMINI_API_KEY || env.GOOGLE_API_KEY,
    openrouter: env.OPENROUTER_API_KEY,
    groq: env.GROQ_API_KEY,
  };
  let chosen = null;
  if (explicit) {
    const key = explicitKey || envKeys[explicit];
    if (APP_PROVIDERS[explicit] && key) chosen = { provider: explicit, key };
  } else {
    for (const provider of ['openai', 'anthropic', 'google', 'openrouter', 'groq']) {
      if (envKeys[provider]) {
        chosen = { provider, key: envKeys[provider] };
        break;
      }
    }
  }
  if (!chosen) return null;
  const def = APP_PROVIDERS[chosen.provider];
  if (!def) return null;
  const baseUrl = env.BUILDERAI_AI_BASE_URL || def.baseUrl;
  if (!baseUrl) return null;
  return {
    provider: chosen.provider,
    apiKey: chosen.key,
    model: env.BUILDERAI_AI_MODEL || def.suggestedModels[0] || '',
    baseUrl,
  };
}

export function platformAiAvailable() {
  return Boolean(platformConfig());
}

export function savedConfigProblem(user) {
  const cfg = user?.aiConfig;
  if (!cfg || !cfg.provider) return null;
  const def = APP_PROVIDERS[cfg.provider];
  if (!def) {
    return `Your saved AI provider "${cfg.provider}" is not supported. Choose a provider again in AI Settings.`;
  }
  if (!cfg.encryptedKey) {
    return 'Your saved AI provider has no stored key. Reconnect it in AI Settings.';
  }
  if (!decryptSecret(cfg.encryptedKey)) {
    return 'Your saved AI provider key could not be decrypted on this server. Re-enter your API key in AI Settings.';
  }
  return null;
}

export function userByokConfig(user) {
  const cfg = user?.aiConfig;
  if (!cfg || !cfg.provider || !cfg.encryptedKey) return null;
  const def = APP_PROVIDERS[cfg.provider];
  if (!def) return null;
  const apiKey = decryptSecret(cfg.encryptedKey);
  if (!apiKey) return null;
  return {
    provider: cfg.provider,
    apiKey,
    model: cfg.model || def.suggestedModels[0] || '',
    baseUrl: cfg.baseUrl || def.baseUrl,
    label: cfg.label || def.label,
  };
}

/**
 * Decide which engine handles this user's request.
 * Priority: user's own connected provider → BuilderAI platform AI → Local Starter Engine.
 */
export function resolveEngine(user) {
  const problem = savedConfigProblem(user);
  if (problem) {
    return {
      mode: 'invalid',
      provider: user.aiConfig.provider,
      model: '',
      label: 'AI provider needs attention',
      problem,
    };
  }
  const byok = userByokConfig(user);
  if (byok) return { mode: 'byok', ...byok, label: byok.label || APP_PROVIDERS[byok.provider].label };
  const platform = platformConfig();
  if (platform) {
    const def = APP_PROVIDERS[platform.provider];
    return { mode: 'platform', ...platform, label: `${def.label} (BuilderAI AI)` };
  }
  return { mode: 'local', label: 'Local Starter Engine', provider: 'local', model: 'deterministic' };
}

export function engineSummary(user) {
  const engine = resolveEngine(user);
  return {
    mode: engine.mode,
    provider: engine.mode === 'local' ? 'local' : engine.provider,
    model: engine.mode === 'local' ? 'starter' : engine.model,
    label: engine.label,
    platformAvailable: platformAiAvailable(),
    byokConfigured: Boolean(user?.aiConfig?.encryptedKey),
    configError: engine.mode === 'invalid' ? engine.problem : null,
  };
}

// ------------------------------------------------------------------ usage protection

const DAILY_PER_USER = Number(process.env.BUILDERAI_DAILY_USER_LIMIT || 40);
const DAILY_GLOBAL = Number(process.env.BUILDERAI_DAILY_GLOBAL_LIMIT || 400);

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function checkAiQuota(user) {
  const day = todayKey();
  // Fair-use limits protect BuilderAI AI (platform provider) only. Users bringing their own key are not capped.
  const platformEntry = (u) => u.day === day && u.mode === 'platform';
  const userUses = data.aiUsage.filter((u) => platformEntry(u) && u.userId === user.id).length;
  const totalUses = data.aiUsage.filter((u) => platformEntry(u)).length;
  if (userUses >= DAILY_PER_USER) {
    return {
      ok: false,
      message: `You've reached today's BuilderAI AI generation limit (${DAILY_PER_USER}). It resets at midnight UTC — or connect your own AI provider in AI Settings for unlimited use.`,
    };
  }
  if (totalUses >= DAILY_GLOBAL) {
    return {
      ok: false,
      message: 'BuilderAI AI is at capacity for today. Please try again tomorrow, or connect your own AI provider in AI Settings.',
    };
  }
  return { ok: true };
}

function recordAiUsage({ user, engine, kind, usage, model, startedAt, ok, error }) {
  const entry = {
    id: newId(6),
    day: todayKey(),
    userId: user.id,
    mode: engine.mode,
    provider: engine.provider,
    model,
    kind,
    ok,
    ms: Date.now() - startedAt,
    promptTokens: usage?.prompt_tokens ?? usage?.input_tokens ?? usage?.promptTokenCount ?? 0,
    completionTokens: usage?.completion_tokens ?? usage?.output_tokens ?? usage?.candidatesTokenCount ?? 0,
    error: error || null,
    at: Date.now(),
  };
  data.aiUsage.push(entry);
  const cutoff = Date.now() - 1000 * 60 * 60 * 24 * 30;
  if (data.aiUsage.length > 4000) data.aiUsage = data.aiUsage.filter((u) => u.at > cutoff);
  persist();
}

// ------------------------------------------------------------------ JSON extraction

export function extractJson(text) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new AiError('The AI provider returned an empty response.', { code: 'empty_response' });
  }
  let s = text.trim();
  const fence = /```(?:json|javascript|js)?\s*([\s\S]*?)```/i.exec(s);
  if (fence) s = fence[1].trim();

  const tryParse = (candidate) => {
    try {
      return JSON.parse(candidate);
    } catch {
      return undefined;
    }
  };

  let direct = tryParse(s);
  if (direct !== undefined) return direct;

  // Find the first balanced JSON object or array, respecting strings/escapes.
  const start = s.search(/[{\[]/);
  if (start === -1) throw new AiError('The AI provider did not return valid JSON.', { code: 'bad_json' });
  const open = s[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) {
        const candidate = s.slice(start, i + 1);
        const parsed = tryParse(candidate);
        if (parsed !== undefined) return parsed;
        break;
      }
    }
  }
  throw new AiError('The AI provider returned malformed JSON that could not be parsed.', { code: 'bad_json' });
}

function asFiles(payload) {
  if (!payload || typeof payload !== 'object') return [];
  const raw = Array.isArray(payload.files) ? payload.files : [];
  return normalizeFiles(
    raw.map((f) => ({
      path: f?.path ?? f?.name ?? '',
      content: typeof f?.content === 'string' ? f.content : typeof f?.code === 'string' ? f.code : '',
    })),
  );
}

// ------------------------------------------------------------------ generation

export async function generateProject({ user, type, prompt, settings = {}, onProgress = () => {}, signal }) {
  const engine = resolveEngine(user);
  if (engine.mode === 'invalid') {
    throw new AiError(engine.problem, { status: 400, code: 'invalid_config', provider: engine.provider });
  }
  const startedAt = Date.now();
  const steps = [
    { id: 'understanding', label: 'Understanding your idea' },
    { id: 'planning', label: 'Planning your application' },
    { id: 'components', label: 'Creating components' },
    { id: 'code', label: 'Writing application code' },
    { id: 'checking', label: 'Checking the project' },
    { id: 'preview', label: 'Preparing your preview' },
  ];
  const emit = (stage, detail) => onProgress({ stage, label: steps.find((s) => s.id === stage)?.label || stage, detail });

  if (engine.mode === 'local') {
    emit('understanding', 'Reading your description');
    emit('planning', 'Selecting a starter architecture');
    emit('components', 'Building the page structure');
    emit('code', 'Adding interaction logic');
    const result = localGenerate({ prompt, type, settings });
    emit('checking', 'Running structural and syntax checks');
    const validation = validateFiles(result.files, type);
    if (!validation.ok) {
      return {
        ok: false,
        engine: { mode: 'local', provider: 'local', model: 'starter', label: engine.label },
        error: { message: 'The Local Starter Engine produced an invalid project.', details: validation.errors },
      };
    }
    emit('preview', 'Preview ready');
    return {
      ok: true,
      engine: { mode: 'local', provider: 'local', model: 'starter', label: engine.label },
      notice: 'No AI provider is connected, so the Local Starter Engine built a working starter app from templates. It is deterministic, not AI. Connect a provider in AI Settings to generate fully custom apps.',
      projectName: settings.name || result.projectName,
      summary: result.summary,
      plan: result.plan,
      pages: result.pages,
      features: result.features,
      files: result.files,
      validation,
    };
  }

  // ---------- AI path ----------
  emit('understanding', 'Reading your description');
  emit('planning', `Asking ${engine.label} for an architecture`);
  let totalUsage = { promptTokens: 0, completionTokens: 0 };
  let modelUsed = engine.model;

  const call = async (system, userMsg, { maxTokens = 6000, temperature = 0.4, timeoutMs = 150000, kind = 'generate' } = {}) => {
    const res = await chatComplete({
      provider: engine.provider,
      apiKey: engine.apiKey,
      model: engine.model,
      baseUrl: engine.baseUrl,
      system,
      messages: [{ role: 'user', content: userMsg }],
      maxTokens,
      temperature,
      timeoutMs,
      signal,
    });
    modelUsed = res.model || modelUsed;
    totalUsage.promptTokens += res.usage?.prompt_tokens ?? res.usage?.input_tokens ?? res.usage?.promptTokenCount ?? 0;
    totalUsage.completionTokens += res.usage?.completion_tokens ?? res.usage?.output_tokens ?? res.usage?.candidatesTokenCount ?? 0;
    recordAiUsage({ user, engine, kind, usage: res.usage, model: modelUsed, startedAt, ok: true });
    return res.text;
  };

  let plan;
  try {
    const planText = await call(planSystem(), planUser({ prompt, type, settings }), { maxTokens: 2500, temperature: 0.5 });
    plan = extractJson(planText);
  } catch (err) {
    recordAiUsage({ user, engine, kind: 'plan', usage: null, model: modelUsed, startedAt, ok: false, error: err.message });
    throw normalizeEngineError(err, engine);
  }

  plan = {
    projectName: String(plan?.projectName || settings.name || 'Untitled project').slice(0, 60),
    summary: String(plan?.summary || '').slice(0, 400),
    plan: Array.isArray(plan?.plan) ? plan.plan.map((s) => String(s).slice(0, 160)).slice(0, 6) : [],
    pages: Array.isArray(plan?.pages) ? plan.pages.map(String).slice(0, 10) : [],
    features: Array.isArray(plan?.features) ? plan.features.map(String).slice(0, 10) : [],
    files: Array.isArray(plan?.files)
      ? plan.files
          .map((f) => ({ path: String(f?.path || ''), purpose: String(f?.purpose || '') }))
          .filter((f) => f.path)
          .slice(0, 8)
      : [],
  };
  if (!plan.files.length) {
    plan.files = [
      { path: 'index.html', purpose: 'Entry point and markup' },
      { path: 'styles.css', purpose: 'Visual design' },
      { path: 'app.js', purpose: 'Interactive behaviour' },
    ];
  }
  if (!plan.files.some((f) => f.path === 'index.html')) {
    plan.files.unshift({ path: 'index.html', purpose: 'Entry point and markup' });
  }
  emit('planning', plan.summary || 'Plan ready');
  onProgress({ stage: 'plan', label: 'Planning your application', detail: plan.summary, plan: { summary: plan.summary, steps: plan.plan, pages: plan.pages, features: plan.features, files: plan.files.map((f) => f.path) } });

  emit('components', 'Writing markup and styles');
  let files = [];
  try {
    const structureRaw = await call(codeSystem(), structureUser({ prompt, type, plan, settings }), { maxTokens: 12000, temperature: 0.45 });
    files = asFiles(extractJson(structureRaw));
  } catch (err) {
    recordAiUsage({ user, engine, kind: 'structure', usage: null, model: modelUsed, startedAt, ok: false, error: err.message });
    throw normalizeEngineError(err, engine);
  }
  if (!files.length) {
    throw new AiError('The AI provider returned the plan but no markup files.', { code: 'empty_files', provider: engine.provider });
  }
  emit('code', 'Writing application logic');
  let structure;
  try {
    structure = summarizeStructure(files);
    const logicRaw = await call(codeSystem(), logicUser({ prompt, type, plan, structure, settings }), { maxTokens: 12000, temperature: 0.35 });
    const logicFiles = asFiles(extractJson(logicRaw));
    if (logicFiles.length) files = mergeFiles(files, logicFiles);
  } catch (err) {
    recordAiUsage({ user, engine, kind: 'logic', usage: null, model: modelUsed, startedAt, ok: false, error: err.message });
    // Markup exists; report the truth rather than pretending the app is complete.
    throw normalizeEngineError(err, engine, 'The AI provider could not finish the application logic step.');
  }

  emit('checking', 'Validating structure, references and syntax');
  let validation = validateFiles(files, type);
  let repairAttempts = 0;
  while (!validation.ok && repairAttempts < 2) {
    repairAttempts++;
    emit('checking', `Fixing ${validation.errors.length} validation issue${validation.errors.length === 1 ? '' : 's'} (attempt ${repairAttempts})`);
    try {
      const raw = await call(codeSystem(), repairUser({ errors: validation.errors, files, type }), { maxTokens: 12000, temperature: 0.2, kind: 'repair' });
      const fixed = asFiles(extractJson(raw));
      if (!fixed.length) break;
      files = mergeFiles(files, fixed);
    } catch (err) {
      recordAiUsage({ user, engine, kind: 'repair', usage: null, model: modelUsed, startedAt, ok: false, error: err.message });
      if (err instanceof AiError && err.code === 'cancelled') throw normalizeEngineError(err, engine);
      break;
    }
    validation = validateFiles(files, type);
  }

  if (!validation.ok) {
    return {
      ok: false,
      engine: { mode: engine.mode, provider: engine.provider, model: modelUsed, label: engine.label },
      error: {
        message: 'The generated project did not pass validation, so it was not saved.',
        details: validation.errors,
      },
      plan,
    };
  }

  emit('preview', 'Preview ready');
  return {
    ok: true,
    engine: { mode: engine.mode, provider: engine.provider, model: modelUsed, label: engine.label },
    projectName: settings.name || plan.projectName,
    summary: plan.summary,
    plan: plan.plan,
    pages: plan.pages,
    features: plan.features,
    files,
    validation,
    usage: totalUsage,
  };
}

// ------------------------------------------------------------------ conversational edit

export async function editProject({ user, project, message, onProgress = () => {}, signal }) {
  const engine = resolveEngine(user);
  if (engine.mode === 'invalid') {
    throw new AiError(engine.problem, { status: 400, code: 'invalid_config', provider: engine.provider });
  }
  const startedAt = Date.now();
  const emit = (stage, detail) => onProgress({ stage, label: stage, detail });
  const type = project.type || 'website';

  if (engine.mode === 'local') {
    emit('understanding', 'Checking which changes the Local Starter Engine supports');
    const existing = project.files || [];
    const attempt = localEdit({ files: existing, message });
    if (!attempt.supported) {
      return {
        ok: false,
        engine: { mode: 'local', provider: 'local', model: 'starter', label: engine.label },
        error: {
          message: attempt.message,
          details: ['Connect your own AI provider in AI Settings (or enable BuilderAI AI) to apply structural changes.'],
          code: 'local_limited',
        },
      };
    }
    emit('checking', 'Validating the updated project');
    const merged = applyPatch(existing, { files: attempt.files, deleted: [] });
    const validation = validateFiles(merged, type);
    if (!validation.ok) {
      return {
        ok: false,
        engine: { mode: 'local', provider: 'local', model: 'starter', label: engine.label },
        error: { message: 'That change would break the project, so it was not applied.', details: validation.errors },
      };
    }
    emit('done', 'Changes applied');
    return {
      ok: true,
      engine: { mode: 'local', provider: 'local', model: 'starter', label: engine.label },
      message: attempt.message,
      files: merged,
      changed: attempt.files.map((f) => f.path),
      deleted: [],
      validation,
    };
  }

  emit('understanding', 'Sending your project context to the AI');
  const ctxFiles = (project.files || []).slice(0, 14);
  let payload;
  try {
    const raw = await chatComplete({
      provider: engine.provider,
      apiKey: engine.apiKey,
      model: engine.model,
      baseUrl: engine.baseUrl,
      system: editSystem(),
      messages: [{ role: 'user', content: editUser({ prompt: project.prompt, type, plan: project.plan, files: ctxFiles, message }) }],
      maxTokens: 14000,
      temperature: 0.35,
      timeoutMs: 160000,
      signal,
    });
    recordAiUsage({ user, engine, kind: 'edit', usage: raw.usage, model: raw.model || engine.model, startedAt, ok: true });
    payload = extractJson(raw.text);
  } catch (err) {
    recordAiUsage({ user, engine, kind: 'edit', usage: null, model: engine.model, startedAt, ok: false, error: err.message });
    throw normalizeEngineError(err, engine, 'The AI provider could not apply this change.');
  }

  emit('code', 'Applying file changes');
  let incoming = asFiles(payload);
  let deleted = Array.isArray(payload?.deleted) ? payload.deleted.map(String) : [];
  if (!incoming.length && !deleted.length) {
    return {
      ok: false,
      engine: { mode: engine.mode, provider: engine.provider, model: engine.model, label: engine.label },
      error: {
        message: String(payload?.message || 'The AI replied without returning any file changes.'),
        details: ['Try rephrasing the request, or make a more specific change.'],
      },
    };
  }

  const existing = project.files || [];
  let merged = applyPatch(existing, { files: incoming, deleted });
  // Guard: never let an edit delete index.html or all files.
  if (!merged.some((f) => f.path === 'index.html') || !merged.length) {
    merged = applyPatch(existing, { files: incoming.filter((f) => f.path === 'index.html'), deleted: [] });
  }

  emit('checking', 'Validating the updated project');
  let validation = validateFiles(merged, type);

  if (!validation.ok) {
    // One targeted repair round before giving up — and never keep a broken edit.
    try {
      const raw = await chatComplete({
        provider: engine.provider,
        apiKey: engine.apiKey,
        model: engine.model,
        baseUrl: engine.baseUrl,
        system: codeSystem(),
        messages: [
          {
            role: 'user',
            content: repairUser({ errors: validation.errors, files: merged, type }),
          },
        ],
        maxTokens: 12000,
        temperature: 0.15,
        timeoutMs: 140000,
        signal,
      });
      recordAiUsage({ user, engine, kind: 'repair', usage: raw.usage, model: raw.model || engine.model, startedAt, ok: true });
      const fixed = asFiles(extractJson(raw.text));
      if (fixed.length) {
        merged = mergeFiles(merged, fixed);
        validation = validateFiles(merged, type);
      }
    } catch (err) {
      recordAiUsage({ user, engine, kind: 'repair', usage: null, model: engine.model, startedAt, ok: false, error: err.message });
    }
  }

  if (!validation.ok) {
    return {
      ok: false,
      engine: { mode: engine.mode, provider: engine.provider, model: engine.model, label: engine.label },
      error: {
        message: 'The requested change produced an invalid project, so it was discarded and your project was left untouched.',
        details: validation.errors,
      },
    };
  }

  emit('done', 'Changes applied');
  return {
    ok: true,
    engine: { mode: engine.mode, provider: engine.provider, model: engine.model, label: engine.label },
    message: String(payload?.message || 'Applied your changes.').slice(0, 800),
    files: merged,
    changed: [...new Set([...incoming.map((f) => f.path), ...deleted])],
    deleted,
    validation,
  };
}

export function normalizeEngineError(err, engine, prefix = '') {
  if (err instanceof AiError) {
    const err2 = new AiError(prefix ? `${prefix} ${err.message}` : err.message, { status: err.status, code: err.code, provider: err.provider });
    err2.engine = engine;
    return err2;
  }
  const wrapped = new AiError(prefix ? `${prefix} ${err.message || 'Unexpected error.'}` : err.message || 'Unexpected error.', { code: 'engine_error', provider: engine?.provider });
  wrapped.engine = engine;
  return wrapped;
}

/** Validate a manually edited project before saving. */
export function validateProjectFiles(files, type) {
  const normalized = normalizeFiles(files);
  const validation = validateFiles(normalized, type || 'website');
  const jsErrors = normalized
    .filter((f) => f.path.endsWith('.js'))
    .map((f) => ({ path: f.path, message: checkJsSyntax(f.content) }))
    .filter((e) => e.message);
  return { ...validation, jsErrors, files: normalized };
}

export { TYPE_LABELS };
