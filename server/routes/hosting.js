import express from 'express';
import { data } from '../store.js';
import { isSafePath } from '../ai/validate.js';

const router = express.Router();

const MIME = {
  html: 'text/html; charset=utf-8',
  htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  webmanifest: 'application/manifest+json; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  ico: 'image/x-icon',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  mp4: 'video/mp4',
};

function mimeFor(path) {
  const ext = path.split('.').pop().toLowerCase();
  return MIME[ext] || 'application/octet-stream';
}

function findFile(files, filePath) {
  if (!files) return null;
  const clean = filePath.replace(/^\/+/, '');
  return files.find((f) => f.path === clean) || null;
}

function requestOrigin(req) {
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
  return `${proto}://${String(host).split(',')[0].trim()}`;
}

/**
 * Preview documents run in an opaque origin inside the sandboxed preview
 * iframe, so access to window.localStorage throws. Generated apps expect
 * localStorage to work, so a small in-memory shim is injected before app code.
 */
const PREVIEW_SHIM = `<script>
(function () {
  function MemoryStorage() {
    var store = {};
    this.getItem = function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; };
    this.setItem = function (k, v) { store[String(k)] = String(v); };
    this.removeItem = function (k) { delete store[String(k)]; };
    this.clear = function () { store = {}; };
    this.key = function (i) { var keys = Object.keys(store); return i >= 0 && i < keys.length ? keys[i] : null; };
    Object.defineProperty(this, 'length', { get: function () { return Object.keys(store).length; } });
  }
  var usable = false;
  try { window.localStorage.getItem('__builderai_probe__'); usable = true; } catch (e) { usable = false; }
  if (!usable) {
    try { Object.defineProperty(window, 'localStorage', { configurable: true, value: new MemoryStorage() }); } catch (e) { window.localStorage = new MemoryStorage(); }
    try { Object.defineProperty(window, 'sessionStorage', { configurable: true, value: new MemoryStorage() }); } catch (e) { window.sessionStorage = new MemoryStorage(); }
  }
  // Background workers are unavailable in sandboxed preview frames, so
  // generated apps must avoid relying on them here.
  try {
    Object.defineProperty(window, 'caches', { configurable: true, value: { open: function () { return Promise.resolve({ addAll: function () { return Promise.resolve(); }, add: function () { return Promise.resolve(); }, put: function () { return Promise.resolve(); }, match: function () { return Promise.resolve(undefined); }, keys: function () { return Promise.resolve([]); } }); }, match: function () { return Promise.resolve(undefined); }, has: function () { return Promise.resolve(false); }, delete: function () { return Promise.resolve(false); }, keys: function () { return Promise.resolve([]); } } });
  } catch (e3) {}
  function report(type, message, lineno) {
    try { parent.postMessage({ source: 'builderai-preview', type: type, message: String(message), lineno: lineno || 0 }, '*'); } catch (e) {}
  }
  window.addEventListener('error', function (e) {
    if (e && e.message) report('runtime-error', e.message, e.lineno);
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    report('runtime-error', (r && r.message) || String(r || 'Unhandled promise rejection'), 0);
  });
  var origLog = console.error.bind(console);
  console.error = function () {
    try { report('console-error', Array.prototype.map.call(arguments, String).join(' '), 0); } catch (e) {}
    origLog.apply(null, arguments);
  };
  // Preview documents are loaded as data URLs, so page-to-page links inside a
  // generated multi-page app are routed through the editor instead of letting
  // the sandboxed frame request app or preview documents directly.
  var baseEl = document.querySelector('base[href]');
  var previewBase = null;
  try { previewBase = baseEl ? new URL(baseEl.getAttribute('href'), window.location.href) : null; } catch (e4) { previewBase = null; }
  if (previewBase) {
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var node = e.target;
      var a = node && node.closest ? node.closest('a[href]') : null;
      if (!a) return;
      if (a.target && a.target !== '' && a.target !== '_self') return;
      var href = a.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#' || /^(javascript:|mailto:|tel:|data:|blob:)/i.test(href)) return;
      var url;
      try { url = new URL(href, previewBase.href); } catch (e5) { return; }
      if (url.origin !== previewBase.origin || url.pathname.indexOf(previewBase.pathname) !== 0) return;
      var lowerPath = url.pathname.toLowerCase();
      if (lowerPath.charAt(lowerPath.length - 1) !== '/' && !lowerPath.endsWith('.html') && !lowerPath.endsWith('.htm')) return;
      e.preventDefault();
      var rel = url.pathname.slice(previewBase.pathname.length);
      if (!rel) rel = 'index.html';
      report('navigate', rel + url.search + url.hash);
    });
  }
})();
</script>`;

function escapeAttr(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function previewDirectives(req) {
  const origin = requestOrigin(req);
  return [
    `default-src ${origin} data: blob: 'unsafe-inline'`,
    `script-src ${origin} data: blob: 'unsafe-inline' 'unsafe-eval'`,
    `style-src ${origin} data: blob: 'unsafe-inline'`,
    `img-src ${origin} data: blob:`,
    `font-src ${origin} data:`,
    `media-src ${origin} data: blob:`,
    `connect-src 'none'`,
    `object-src 'none'`,
    `frame-src 'none'`,
    `worker-src 'none'`,
    `form-action 'none'`,
    `base-uri ${origin}`,
  ];
}

function previewCsp(req) {
  return [
    ...previewDirectives(req),
    `frame-ancestors 'self'`,
    // Unique opaque origin: no cookies, no access to BuilderAI storage.
    `sandbox allow-scripts allow-forms allow-popups allow-modals allow-downloads allow-pointer-lock`,
  ].join('; ');
}

function injectPreviewHead(html, req, project) {
  const origin = requestOrigin(req);
  const previewBase = `${origin}/preview/${encodeURIComponent(project.id)}/${encodeURIComponent(project.previewKey)}/`;
  const head = `<meta http-equiv="Content-Security-Policy" content="${escapeAttr(previewDirectives(req).join('; '))}">\n<base href="${escapeAttr(previewBase)}">\n${PREVIEW_SHIM}`;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => `${m}\n${head}`);
  if (/<!doctype[^>]*>/i.test(html)) return html.replace(/<!doctype[^>]*>/i, (m) => `${m}\n${head}`);
  return head + html;
}

const PUBLISHED_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "frame-src 'self'",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

function serveProjectFile(req, res, project, files, filePath, { preview }) {
  let clean = String(filePath || '').replace(/^\/+/, '');
  if (!clean) clean = 'index.html';
  if (!isSafePath(clean)) return res.status(400).type('text/plain').send('Invalid file path.');
  let file = findFile(files, clean);
  if (!file && !/\.[a-z0-9]+$/i.test(clean)) file = findFile(files, `${clean}/index.html`);
  if (!file && clean.endsWith('/')) file = findFile(files, `${clean}index.html`);
  if (!file && (!FILE_EXT.has(clean.split('.').pop()?.toLowerCase() || ''))) file = findFile(files, 'index.html');
  if (!file) return res.status(404).type('text/plain').send('Not found.');

  const isHtml = /\.html?$/i.test(file.path);
  res.setHeader('Content-Type', mimeFor(file.path));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (preview) {
    res.setHeader('Content-Security-Policy', previewCsp(req));
    res.setHeader('Referrer-Policy', 'no-referrer');
  } else {
    res.setHeader('Content-Security-Policy', PUBLISHED_CSP);
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  }
  if (isHtml && preview) {
    return res.send(injectPreviewHead(file.content, req, project));
  }
  return res.send(file.content);
}

const FILE_EXT = new Set(['html', 'htm', 'css', 'js', 'mjs', 'json', 'webmanifest', 'txt', 'svg', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'mp3', 'wav', 'ogg', 'mp4']);

// ------------------------------------------------------------------ preview

function previewFrameDocument(basePath, start) {
  const json = (value) => JSON.stringify(value).replace(/</g, () => '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Preview</title>
<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#fff}iframe{display:block;width:100%;height:100%;border:0}</style>
</head>
<body>
<iframe id="preview" title="Generated application preview" sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-downloads allow-pointer-lock"></iframe>
<script>
(function () {
  var basePath = ${json(basePath)};
  var start = ${json(start)};
  var frame = document.getElementById('preview');
  var seq = 0;
  function cleanRelative(raw) {
    var clean = String(raw || '').split('#')[0].replace(/^\\/+/, '');
    if (!clean || clean.length > 240 || clean.indexOf('..') !== -1 || clean.indexOf('\\\\') !== -1 || /^[a-z][a-z0-9+.-]*:/i.test(clean)) return '';
    return clean;
  }
  function notifyError(message) {
    try { window.parent.postMessage({ source: 'builderai-preview', type: 'runtime-error', message: String(message || 'Preview error'), lineno: 0 }, location.origin); } catch (e) {}
  }
  function load(rel) {
    var id = ++seq;
    fetch(location.origin + basePath + rel, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('Preview request failed (' + res.status + ').');
        return res.text();
      })
      .then(function (html) {
        if (id !== seq) return;
        if (!/<meta[^>]+http-equiv=["']?Content-Security-Policy/i.test(html)) throw new Error('Preview security policy is missing.');
        frame.src = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
      })
      .catch(function (err) { if (id === seq) notifyError('Could not load preview: ' + ((err && err.message) || 'unknown error')); });
  }
  window.addEventListener('message', function (ev) {
    if (ev.source !== frame.contentWindow) return;
    var d = ev.data;
    if (!d || typeof d !== 'object' || d.source !== 'builderai-preview') return;
    if (d.type === 'navigate') {
      var rel = cleanRelative(d.message);
      if (rel) load(rel);
      return;
    }
    try { window.parent.postMessage(d, location.origin); } catch (e) {}
  });
  load(start);
})();
</script>
</body>
</html>`;
}

router.get(['/preview-frame/:projectId/:key', '/preview-frame/:projectId/:key/*splat'], (req, res) => {
  const project = data.projects.find((p) => p.id === req.params.projectId);
  if (!project || !project.previewKey || project.previewKey !== req.params.key) {
    return res.status(404).type('text/plain').send('Preview not found.');
  }
  const splat = req.params.splat;
  const requested = (Array.isArray(splat) ? splat.join('/') : splat || '').replace(/^\/+/, '');
  const start = requested && isSafePath(requested) ? requested : 'index.html';
  const basePath = `/preview/${encodeURIComponent(project.id)}/${encodeURIComponent(project.previewKey)}/`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "frame-ancestors 'self'");
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  return res.send(previewFrameDocument(basePath, start));
});

router.get(['/preview/:projectId/:key', '/preview/:projectId/:key/*splat'], (req, res) => {
  const project = data.projects.find((p) => p.id === req.params.projectId);
  if (!project || !project.previewKey || project.previewKey !== req.params.key) {
    return res.status(404).type('text/plain').send('Preview not found.');
  }
  const splat = req.params.splat;
  const filePath = Array.isArray(splat) ? splat.join('/') : splat || '';
  return serveProjectFile(req, res, project, project.files, filePath, { preview: true });
});

// ------------------------------------------------------------------ published apps

router.get('/p/:slug', (req, res, next) => {
  if (req.path.endsWith('/')) return next();
  const project = data.projects.find((p) => p.slug === req.params.slug && p.publishedFiles);
  if (!project) return next();
  return res.redirect(302, `/p/${encodeURIComponent(project.slug)}/`);
});

router.get(['/p/:slug/', '/p/:slug/*splat'], (req, res) => {
  const project = data.projects.find((p) => p.slug === req.params.slug && p.publishedFiles);
  if (!project) return res.status(404).type('text/plain').send('This app has not been published.');
  const splat = req.params.splat;
  const filePath = Array.isArray(splat) ? splat.join('/') : splat || '';
  return serveProjectFile(req, res, project, project.publishedFiles, filePath, { preview: false });
});

export default router;
