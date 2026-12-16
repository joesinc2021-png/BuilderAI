import express from 'express';
import crypto from 'node:crypto';
import { data, newId, persist } from '../store.js';
import { requireAuth } from '../auth.js';
import {
  generateProject,
  editProject,
  validateProjectFiles,
  checkAiQuota,
  resolveEngine,
  engineSummary,
  normalizeEngineError,
} from '../ai/engine.js';
import { AiError } from '../ai/providers.js';
import { localGenerate } from '../ai/local.js';
import { templateCatalog, getTemplate } from '../templates.js';
import { validateFiles } from '../ai/validate.js';

const router = express.Router();
export const templatesRouter = express.Router();

const PROJECT_TYPES = ['website', 'webapp', 'game', 'mobile'];
const MAX_VERSIONS = 30;
const MAX_CONVERSATIONS = 20;
const MAX_MESSAGES = 200;
const MAX_PROMPT = 4000;
const MAX_FILES_SAVE = 24;

// ------------------------------------------------------------------ helpers

function previewPath(project) {
  return `/preview/${project.id}/${project.previewKey}/index.html`;
}

function publicUrl(project) {
  return project.slug ? `/p/${project.slug}/` : null;
}

function summarize(project, { withPreviewKey = false } = {}) {
  return {
    id: project.id,
    name: project.name,
    type: project.type,
    status: project.status,
    summary: project.summary || '',
    pages: project.pages || [],
    features: project.features || [],
    fileCount: (project.files || []).length,
    engine: project.engine || null,
    slug: project.slug || null,
    publicUrl: publicUrl(project),
    publishedAt: project.publishedAt || null,
    hasUnpublishedChanges: Boolean(project.slug && project.updatedAt > (project.publishedAt || 0)),
    previewUrl: previewPath(project),
    previewKey: withPreviewKey ? project.previewKey : undefined,
    colors: project.settings?.colors || '',
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

function findOwnedProject(req) {
  const project = data.projects.find((p) => p.id === req.params.id);
  // Return 404 for other users' projects so IDs cannot be probed.
  if (!project || project.userId !== req.user.id) return null;
  return project;
}

function slugify(name) {
  const base = String(name || 'app')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28) || 'app';
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

function uniqueSlug(name, excludeId) {
  for (let i = 0; i < 5; i++) {
    const slug = slugify(name);
    if (!data.projects.some((p) => p.slug === slug && p.id !== excludeId)) return slug;
  }
  return `${slugify(name)}-${Date.now().toString(36)}`;
}

function pushVersion(project, { label, message }) {
  const n = (project.versions?.[0]?.n || 0) + 1;
  project.versions = project.versions || [];
  project.versions.unshift({
    id: newId(8),
    n,
    label: label || 'Version',
    message: message || '',
    createdAt: Date.now(),
    files: project.files.map((f) => ({ path: f.path, content: f.content })),
  });
  if (project.versions.length > MAX_VERSIONS) project.versions.length = MAX_VERSIONS;
}

function newProjectDoc({ userId, name, type, prompt, settings, files, engine, summary, plan, pages, features }) {
  const now = Date.now();
  const project = {
    id: newId(10),
    userId,
    name: String(name || 'Untitled project').slice(0, 60),
    type: PROJECT_TYPES.includes(type) ? type : 'website',
    prompt: String(prompt || '').slice(0, MAX_PROMPT),
    settings: settings || {},
    summary: summary || '',
    plan: plan || [],
    pages: pages || [],
    features: features || [],
    files,
    engine,
    status: 'draft',
    slug: null,
    publishedFiles: null,
    publishedAt: null,
    previewKey: crypto.randomBytes(12).toString('hex'),
    versions: [],
    conversations: [],
    createdAt: now,
    updatedAt: now,
  };
  pushVersion(project, { label: 'Initial generation', message: 'Created the first version of this project.' });
  return project;
}

function createConversation(project, title) {
  const now = Date.now();
  const conv = {
    id: newId(8),
    title: String(title || 'New conversation').slice(0, 80),
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  project.conversations = project.conversations || [];
  project.conversations.unshift(conv);
  if (project.conversations.length > MAX_CONVERSATIONS) project.conversations.length = MAX_CONVERSATIONS;
  return conv;
}

function pushMessage(conv, message) {
  conv.messages.push({ id: newId(6), at: Date.now(), ...message });
  if (conv.messages.length > MAX_MESSAGES) conv.messages.splice(0, conv.messages.length - MAX_MESSAGES);
  conv.updatedAt = Date.now();
}

function sseStart(res) {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
}

function sseSend(res, payload) {
  if (res.writableEnded) return;
  try {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  } catch { /* client disconnected */ }
}

function sseEnd(res) {
  if (!res.writableEnded) res.end();
}

function cleanSettings(input) {
  const s = input && typeof input === 'object' ? input : {};
  const pick = (v, max = 400) => (v === undefined || v === null ? '' : String(v).slice(0, max).trim());
  return {
    name: pick(s.name, 60),
    designStyle: pick(s.designStyle, 80),
    colors: pick(s.colors, 160),
    devices: pick(s.devices, 120),
    features: pick(s.features, 500),
    technology: pick(s.technology, 120),
  };
}

// ------------------------------------------------------------------ templates

templatesRouter.get('/templates', (req, res) => {
  res.json({ templates: templateCatalog() });
});

// ------------------------------------------------------------------ collection routes

router.get('/', requireAuth, (req, res) => {
  const projects = data.projects
    .filter((p) => p.userId === req.user.id)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((p) => summarize(p));
  res.json({ projects, engine: engineSummary(req.user) });
});

router.post('/', requireAuth, (req, res) => {
  const { name, type, prompt } = req.body || {};
  if (!PROJECT_TYPES.includes(type)) {
    return res.status(400).json({ error: 'Choose a project type: website, webapp, game or mobile.' });
  }
  const projectName = String(name || '').trim().slice(0, 60) || 'Untitled project';
  const blankFiles = [
    {
      path: 'index.html',
      content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="description" content="${projectName.replace(/"/g, '&quot;')} — created with BuilderAI." />
  <title>${projectName.replace(/</g, '&lt;')}</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="shell">
    <span class="badge">Blank project</span>
    <h1>${projectName.replace(/</g, '&lt;')}</h1>
    <p>This project is empty. Ask the AI on the left to build something, or edit the files on the right.</p>
    <button id="cta" type="button">Click me</button>
    <p id="out" class="out" role="status" aria-live="polite"></p>
  </main>
  <script defer src="app.js"></script>
</body>
</html>
`,
    },
    {
      path: 'styles.css',
      content: `:root {
  --bg: #090b14;
  --surface: #171d30;
  --text: #f7f8ff;
  --muted: #a2a9bd;
  --accent: #8157ff;
  --radius: 16px;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
  background: radial-gradient(circle at 20% 0%, #1b1440, var(--bg) 60%);
  color: var(--text);
}
.shell { max-width: 560px; padding: 40px 24px; text-align: center; }
.badge {
  display: inline-block; padding: 5px 12px; border-radius: 999px;
  background: rgba(129, 87, 255, 0.18); color: #c9b8ff; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase;
}
h1 { font-size: clamp(28px, 5vw, 42px); margin: 18px 0 10px; }
p { color: var(--muted); line-height: 1.6; }
button {
  margin-top: 18px; padding: 12px 22px; border-radius: var(--radius); border: 0;
  background: linear-gradient(135deg, var(--accent), #4b9dff); color: #fff; font-size: 15px; font-weight: 600; cursor: pointer;
}
button:hover { filter: brightness(1.08); }
.out { min-height: 24px; color: #2fd18b; }
`,
    },
    {
      path: 'app.js',
      content: `const button = document.getElementById('cta');
const out = document.getElementById('out');
let clicks = 0;
button.addEventListener('click', () => {
  clicks += 1;
  out.textContent = 'You clicked ' + clicks + (clicks === 1 ? ' time' : ' times') + '.';
});
`,
    },
  ];
  const project = newProjectDoc({
    userId: req.user.id,
    name: projectName,
    type,
    prompt: String(prompt || '').slice(0, MAX_PROMPT),
    settings: { name: projectName },
    files: blankFiles,
    engine: { mode: 'blank', provider: 'none', model: 'none', label: 'Blank project' },
    summary: 'A blank project ready for instructions.',
    plan: [],
  });
  data.projects.push(project);
  persist();
  res.status(201).json({ project: { ...summarize(project), files: project.files, conversations: project.conversations, versions: project.versions } });
});

router.post('/from-template', requireAuth, (req, res) => {
  const template = getTemplate(String(req.body?.templateId || ''));
  if (!template) return res.status(404).json({ error: 'That template does not exist.' });
  const generated = localGenerate({ prompt: template.prompt, type: template.type, settings: template.settings });
  const validation = validateFiles(generated.files, template.type);
  if (!validation.ok) {
    return res.status(500).json({ error: 'The template starter failed validation.', details: validation.errors });
  }
  const project = newProjectDoc({
    userId: req.user.id,
    name: template.name,
    type: template.type,
    prompt: template.prompt,
    settings: { ...template.settings, name: template.name },
    files: generated.files,
    engine: { mode: 'local', provider: 'local', model: 'template', label: `Template starter (${template.name})` },
    summary: template.description,
    plan: generated.plan,
    pages: generated.pages,
    features: generated.features,
  });
  project.conversations = [
    {
      id: newId(8),
      title: 'Project start',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [
        { id: newId(6), role: 'user', kind: 'prompt', at: Date.now(), content: template.prompt },
        {
          id: newId(6),
          role: 'assistant',
          kind: 'summary',
          at: Date.now(),
          engineLabel: 'Template starter',
          content: `Started a working ${template.name} project from the template catalog. ${template.description} Ask me for changes whenever you're ready.`,
        },
      ],
    },
  ];
  data.projects.push(project);
  persist();
  res.status(201).json({ project: { ...summarize(project), files: project.files, conversations: project.conversations, versions: project.versions } });
});

// ------------------------------------------------------------------ generation (SSE)

router.post('/generate', requireAuth, async (req, res) => {
  const type = String(req.body?.type || '');
  const prompt = String(req.body?.prompt || '').trim();
  const settings = cleanSettings(req.body?.settings);

  if (!PROJECT_TYPES.includes(type)) {
    return res.status(400).json({ error: 'Choose a valid project type before generating.' });
  }
  if (prompt.length < 12) {
    return res.status(400).json({ error: 'Describe your idea in at least a sentence (12 characters or more).' });
  }
  if (prompt.length > MAX_PROMPT) {
    return res.status(400).json({ error: 'That description is too long. Keep it under 4000 characters.' });
  }

  const engine = resolveEngine(req.user);
  if (engine.mode === 'invalid') {
    return res.status(400).json({ error: engine.problem, code: 'invalid_config' });
  }
  if (engine.mode === 'platform') {
    const quota = checkAiQuota(req.user);
    if (!quota.ok) return res.status(429).json({ error: quota.message, code: 'quota' });
  }

  sseStart(res);
  let finished = false;
  const abort = new AbortController();
  res.on('close', () => {
    if (!finished) abort.abort();
  });
  // Heartbeat keeps proxies from closing long generations.
  const heartbeat = setInterval(() => {
    if (!res.writableEnded) {
      try { res.write(': ping\n\n'); } catch { /* closed */ }
    } else clearInterval(heartbeat);
  }, 15000);

  const cleanup = () => {
    clearInterval(heartbeat);
    sseEnd(res);
  };

  try {
    const result = await generateProject({
      user: req.user,
      type,
      prompt,
      settings,
      onProgress: (ev) => sseSend(res, { type: 'progress', ...ev }),
      signal: abort.signal,
    });

    if (!result.ok) {
      finished = true;
      sseSend(res, { type: 'error', error: result.error?.message || 'Generation failed.', details: result.error?.details || [] });
      return cleanup();
    }

    const project = newProjectDoc({
      userId: req.user.id,
      name: settings.name || result.projectName,
      type,
      prompt,
      settings: { ...settings, name: settings.name || result.projectName },
      files: result.files,
      engine: result.engine,
      summary: result.summary,
      plan: result.plan,
      pages: result.pages,
      features: result.features,
    });
    const conv = createConversation(project, prompt.slice(0, 60));
    pushMessage(conv, { role: 'user', kind: 'prompt', content: prompt });
    pushMessage(conv, {
      role: 'assistant',
      kind: 'summary',
      engineLabel: result.engine.label,
      content: [
        result.summary || 'Your project is ready.',
        result.plan?.length ? `\n\nWhat I built:\n${result.plan.map((s) => `• ${s}`).join('\n')}` : '',
      ].join(''),
    });
    data.projects.push(project);
    persist();
    finished = true;
    sseSend(res, {
      type: 'done',
      projectId: project.id,
      project: { ...summarize(project), files: project.files, conversations: project.conversations, versions: project.versions },
      engine: result.engine,
      notice: result.notice || null,
    });
    cleanup();
  } catch (err) {
    finished = true;
    const normalized = err instanceof AiError ? err : normalizeEngineError(err, engine);
    sseSend(res, {
      type: 'error',
      error: normalized.message || 'Generation failed.',
      details: [],
      code: normalized.code || 'engine_error',
    });
    cleanup();
  }
  void finished;
});

// ------------------------------------------------------------------ single project

router.get('/:id', requireAuth, (req, res) => {
  const project = findOwnedProject(req);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  res.json({
    project: {
      ...summarize(project),
      prompt: project.prompt,
      settings: project.settings,
      plan: project.plan,
      files: project.files,
      versions: project.versions.map((v) => ({ id: v.id, n: v.n, label: v.label, message: v.message, createdAt: v.createdAt, fileCount: v.files.length })),
      conversations: project.conversations,
    },
    engine: engineSummary(req.user),
  });
});

router.patch('/:id', requireAuth, (req, res) => {
  const project = findOwnedProject(req);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const { name, settings } = req.body || {};
  let changed = false;
  if (name !== undefined) {
    const clean = String(name).trim().slice(0, 60);
    if (!clean) return res.status(400).json({ error: 'Project name cannot be empty.' });
    project.name = clean;
    changed = true;
  }
  if (settings !== undefined) {
    project.settings = { ...(project.settings || {}), ...cleanSettings(settings) };
    changed = true;
  }
  if (changed) {
    project.updatedAt = Date.now();
    persist();
  }
  res.json({ project: summarize(project) });
});

router.delete('/:id', requireAuth, (req, res) => {
  const project = findOwnedProject(req);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  data.projects = data.projects.filter((p) => p.id !== project.id);
  persist();
  res.json({ ok: true });
});

router.post('/:id/duplicate', requireAuth, (req, res) => {
  const project = findOwnedProject(req);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const copy = JSON.parse(JSON.stringify(project));
  copy.id = newId(10);
  copy.name = `${project.name} (copy)`.slice(0, 60);
  copy.previewKey = crypto.randomBytes(12).toString('hex');
  copy.slug = null;
  copy.status = 'draft';
  copy.publishedFiles = null;
  copy.publishedAt = null;
  copy.versions = [];
  copy.createdAt = Date.now();
  copy.updatedAt = Date.now();
  pushVersion(copy, { label: 'Duplicate', message: `Copied from "${project.name}".` });
  data.projects.push(copy);
  persist();
  res.status(201).json({ project: { ...summarize(copy), files: copy.files, conversations: copy.conversations, versions: copy.versions } });
});

// ------------------------------------------------------------------ files

router.put('/:id/files', requireAuth, (req, res) => {
  const project = findOwnedProject(req);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const files = req.body?.files;
  if (!Array.isArray(files)) return res.status(400).json({ error: 'Send a "files" array.' });
  if (files.length > MAX_FILES_SAVE) {
    return res.status(400).json({ error: `Projects can hold at most ${MAX_FILES_SAVE} files.` });
  }
  const result = validateProjectFiles(files, project.type);
  const kept = result.files;
  if (!kept.length) return res.status(400).json({ error: 'No valid files were provided.' });
  // Structural problems block saving; content-level issues are reported but saved so the user can keep working.
  project.files = kept;
  project.updatedAt = Date.now();
  pushVersion(project, { label: 'Manual edit', message: 'Saved changes made in the code editor.' });
  persist();
  res.json({
    ok: true,
    project: summarize(project),
    files: project.files,
    errors: result.errors || [],
    warnings: result.warnings || [],
    jsErrors: result.jsErrors || [],
    versions: project.versions.map((v) => ({ id: v.id, n: v.n, label: v.label, message: v.message, createdAt: v.createdAt, fileCount: v.files.length })),
  });
});

// ------------------------------------------------------------------ versions

router.post('/:id/versions/:versionId/restore', requireAuth, (req, res) => {
  const project = findOwnedProject(req);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const version = project.versions.find((v) => v.id === req.params.versionId);
  if (!version) return res.status(404).json({ error: 'Version not found.' });
  project.files = version.files.map((f) => ({ path: f.path, content: f.content }));
  project.updatedAt = Date.now();
  pushVersion(project, { label: 'Restore', message: `Restored from version ${version.n} (${version.label}).` });
  persist();
  res.json({
    ok: true,
    project: summarize(project),
    files: project.files,
    versions: project.versions.map((v) => ({ id: v.id, n: v.n, label: v.label, message: v.message, createdAt: v.createdAt, fileCount: v.files.length })),
  });
});

// ------------------------------------------------------------------ conversational editing (SSE)

router.post('/:id/conversations', requireAuth, (req, res) => {
  const project = findOwnedProject(req);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  project.conversations = project.conversations || [];
  const title = String(req.body?.title || 'New conversation').trim().slice(0, 80) || 'New conversation';
  const existingEmpty = project.conversations.find((c) => c.messages.length === 0);
  if (existingEmpty) {
    return res.json({ conversation: existingEmpty, conversations: project.conversations });
  }
  const conversation = createConversation(project, title);
  persist();
  res.status(201).json({
    conversation,
    conversations: project.conversations.map((c) => ({ id: c.id, title: c.title, createdAt: c.createdAt, updatedAt: c.updatedAt, messages: c.messages })),
  });
});

router.post('/:id/conversations/clear', requireAuth, (req, res) => {
  const project = findOwnedProject(req);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  project.conversations = project.conversations || [];
  const requestedId = req.body?.conversationId;
  const conv = requestedId
    ? project.conversations.find((c) => c.id === requestedId)
    : project.conversations[0];
  if (!conv) {
    return res.json({ conversation: null, conversations: [] });
  }
  conv.messages = [];
  conv.title = 'New conversation';
  conv.updatedAt = Date.now();
  persist();
  res.json({
    conversation: conv,
    conversations: project.conversations.map((c) => ({
      id: c.id,
      title: c.title,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      messages: c.messages,
    })),
  });
});

router.post('/:id/chat', requireAuth, async (req, res) => {
  const project = findOwnedProject(req);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const message = String(req.body?.message || '').trim();
  if (message.length < 3) return res.status(400).json({ error: 'Describe the change you want to make.' });
  if (message.length > 2000) return res.status(400).json({ error: 'That message is too long. Keep it under 2000 characters.' });

  const engine = resolveEngine(req.user);
  if (engine.mode === 'invalid') {
    return res.status(400).json({ error: engine.problem, code: 'invalid_config' });
  }
  if (engine.mode === 'platform') {
    const quota = checkAiQuota(req.user);
    if (!quota.ok) return res.status(429).json({ error: quota.message, code: 'quota' });
  }

  sseStart(res);
  let finished = false;
  const abort = new AbortController();
  res.on('close', () => {
    if (!finished) abort.abort();
  });
  const heartbeat = setInterval(() => {
    if (!res.writableEnded) {
      try { res.write(': ping\n\n'); } catch { /* closed */ }
    } else clearInterval(heartbeat);
  }, 15000);
  const cleanup = () => {
    clearInterval(heartbeat);
    sseEnd(res);
  };

  let conv = project.conversations.find((c) => c.id === req.body?.conversationId)
    || project.conversations[0]
    || createConversation(project, message.slice(0, 60));
  const userMessage = { role: 'user', kind: 'edit', content: message };
  pushMessage(conv, userMessage);
  persist();

  try {
    const result = await editProject({
      user: req.user,
      project,
      message,
      onProgress: (ev) => sseSend(res, { type: 'progress', ...ev }),
      signal: abort.signal,
    });

    if (!result.ok) {
      const assistantMsg = {
        role: 'assistant',
        kind: 'error',
        error: true,
        engineLabel: result.engine?.label || engine.label,
        content: result.error?.message || 'The change could not be applied.',
        details: result.error?.details || [],
      };
      pushMessage(conv, assistantMsg);
      persist();
      finished = true;
      sseSend(res, {
        type: 'error',
        error: result.error?.message || 'The change could not be applied.',
        details: result.error?.details || [],
        message: assistantMsg,
        conversationId: conv.id,
      });
      return cleanup();
    }

    // Merge returned files into the stored project and bump its version.
    project.files = result.files.map((f) => ({ path: f.path, content: f.content }));
    project.updatedAt = Date.now();
    pushVersion(project, { label: 'AI edit', message: message.slice(0, 120) });
    pushMessage(conv, {
      role: 'assistant',
      kind: 'edit',
      engineLabel: result.engine.label,
      content: result.message,
      changed: result.changed || [],
      deleted: result.deleted || [],
    });
    persist();
    sseSend(res, {
      type: 'done',
      conversationId: conv.id,
      message: conv.messages[conv.messages.length - 1],
      files: project.files,
      changed: result.changed || [],
      deleted: result.deleted || [],
      project: summarize(project),
      versions: project.versions.map((v) => ({ id: v.id, n: v.n, label: v.label, message: v.message, createdAt: v.createdAt, fileCount: v.files.length })),
      engine: result.engine,
    });
    finished = true;
    cleanup();
  } catch (err) {
    finished = true;
    const normalized = err instanceof AiError ? err : normalizeEngineError(err, engine);
    const assistantMsg = {
      role: 'assistant',
      kind: 'error',
      error: true,
      engineLabel: engine.label,
      content: normalized.message || 'The change could not be applied.',
      details: [],
    };
    pushMessage(conv, assistantMsg);
    persist();
    sseSend(res, { type: 'error', error: assistantMsg.content, details: [], message: assistantMsg, conversationId: conv.id });
    cleanup();
  }
});

// ------------------------------------------------------------------ publishing

router.post('/:id/publish', requireAuth, (req, res) => {
  const project = findOwnedProject(req);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const validation = validateFiles(project.files, project.type);
  if (!validation.ok) {
    return res.status(422).json({
      error: 'This project has errors and cannot be published until they are fixed.',
      details: validation.errors,
    });
  }
  if (!project.slug) project.slug = uniqueSlug(project.name, project.id);
  project.publishedFiles = project.files.map((f) => ({ path: f.path, content: f.content }));
  project.publishedAt = Date.now();
  project.status = 'published';
  project.updatedAt = project.updatedAt;
  persist();
  res.json({ ok: true, project: summarize(project), url: publicUrl(project) });
});

router.post('/:id/unpublish', requireAuth, (req, res) => {
  const project = findOwnedProject(req);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  project.slug = null;
  project.publishedFiles = null;
  project.publishedAt = null;
  project.status = 'draft';
  persist();
  res.json({ ok: true, project: summarize(project) });
});

export default router;
