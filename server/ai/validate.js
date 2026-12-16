import vm from 'node:vm';

const MAX_FILE_BYTES = 300 * 1024;
const MAX_TOTAL_BYTES = 1.5 * 1024 * 1024;
const MAX_FILES = 24;

const SAFE_PATH = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/;

export function isSafePath(p) {
  if (typeof p !== 'string') return false;
  if (!p || p.length > 160) return false;
  if (p.startsWith('/') || p.includes('\\') || p.includes('..')) return false;
  return SAFE_PATH.test(p);
}

export function normalizeFiles(files) {
  const out = new Map();
  for (const file of Array.isArray(files) ? files : []) {
    if (!file || typeof file !== 'object') continue;
    const rawPath = String(file.path || '').trim().replace(/^\.\//, '');
    if (!isSafePath(rawPath)) continue;
    const content = typeof file.content === 'string' ? file.content : '';
    out.set(rawPath, content);
  }
  return [...out.entries()].map(([path, content]) => ({ path, content }));
}

function parseTagRefs(html) {
  const refs = [];
  const re = /(?:src|href)\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html))) {
    const value = m[1].trim();
    if (!value) continue;
    if (/^(https?:|data:|blob:|mailto:|tel:|javascript:|#|\/\/)/i.test(value)) continue;
    const clean = value.split('?')[0].split('#')[0].replace(/^\.\//, '').replace(/^\//, '');
    if (clean && !refs.includes(clean)) refs.push(clean);
  }
  return refs;
}

/**
 * Structural validation of a generated project. Returns concrete, actionable
 * errors so the engine can repair or report a truthful failure.
 */
export function validateFiles(files, type = 'website') {
  const errors = [];
  const warnings = [];
  const list = normalizeFiles(files);

  if (!list.length) {
    return { ok: false, errors: ['No project files were produced.'], warnings };
  }
  if (list.length > MAX_FILES) {
    errors.push(`The project contains ${list.length} files, which exceeds the limit of ${MAX_FILES}.`);
  }

  let total = 0;
  for (const file of list) {
    const bytes = Buffer.byteLength(file.content, 'utf8');
    total += bytes;
    if (!file.content.trim()) errors.push(`File "${file.path}" is empty.`);
    if (bytes > MAX_FILE_BYTES) errors.push(`File "${file.path}" is too large (${Math.round(bytes / 1024)} KB).`);
    if (file.path.endsWith('.js') || file.path.endsWith('.mjs')) {
      const syntaxError = checkJsSyntax(file.content);
      if (syntaxError) errors.push(`JavaScript syntax error in "${file.path}": ${syntaxError}`);
    }
    if (file.path.endsWith('.json')) {
      try {
        JSON.parse(file.content);
      } catch (err) {
        errors.push(`Invalid JSON in "${file.path}": ${err.message}`);
      }
    }
  }
  if (total > MAX_TOTAL_BYTES) errors.push('The generated project is too large to store.');

  const index = list.find((f) => f.path === 'index.html');
  if (!index) {
    errors.push('Missing "index.html" — it is required as the application entry point.');
  } else {
    const html = index.content;
    if (!/<html[\s>]/i.test(html)) errors.push('index.html is missing a root <html> element.');
    if (!/<body[\s>]/i.test(html) || !/<\/body>/i.test(html)) errors.push('index.html is missing a complete <body> section.');
    const scriptOpen = (html.match(/<script[\s>]/gi) || []).length;
    const scriptClose = (html.match(/<\/script>/gi) || []).length;
    if (scriptOpen !== scriptClose) errors.push('index.html has unbalanced <script> tags.');
    if (/\b(?:src|href)\s*=\s*["']\/\//i.test(html)) {
      errors.push('index.html references external protocol-relative resources; generated apps must be self-contained.');
    }
    for (const ref of parseTagRefs(html)) {
      if (/^https?:/i.test(ref)) continue;
      if (!list.some((f) => f.path === ref)) {
        errors.push(`index.html references "${ref}", but that file is missing.`);
      }
    }
  }

  if (type === 'mobile') {
    if (!list.some((f) => f.path.endsWith('manifest.webmanifest') || f.path.endsWith('manifest.json'))) {
      warnings.push('No web app manifest was generated, so installability metadata is incomplete.');
    }
  }
  if (type === 'game' && !list.some((f) => f.path.endsWith('.js'))) {
    warnings.push('The game has no JavaScript file.');
  }

  return { ok: errors.length === 0, errors, warnings };
}

export function checkJsSyntax(code) {
  try {
    // eslint-disable-next-line no-new
    new vm.Script(code, { filename: 'generated.js' });
    return null;
  } catch (err) {
    const msg = String(err && err.message ? err.message : err);
    // Module syntax (import/export) is valid in the browser but not in a classic script.
    if (/import statement|Unexpected token 'export'|Cannot use import/i.test(msg)) return null;
    if (err && typeof err.stack === 'string') {
      const line = /generated\.js:(\d+)/.exec(err.stack);
      return line ? `${msg} (line ${line[1]})` : msg;
    }
    return msg;
  }
}

export function mergeFiles(existing, incoming) {
  const map = new Map(existing.map((f) => [f.path, f.content]));
  for (const file of incoming) map.set(file.path, file.content);
  return [...map.entries()].map(([path, content]) => ({ path, content })).sort((a, b) => a.path.localeCompare(b.path));
}

export function applyPatch(existing, { files = [], deleted = [] }) {
  let result = mergeFiles(existing, normalizeFiles(files));
  if (Array.isArray(deleted) && deleted.length) {
    const drop = new Set(deleted.map((d) => String(d).replace(/^\.\//, '')));
    result = result.filter((f) => !drop.has(f.path));
  }
  return result;
}

export function projectSize(files) {
  return files.reduce((sum, f) => sum + Buffer.byteLength(f.content || '', 'utf8'), 0);
}
