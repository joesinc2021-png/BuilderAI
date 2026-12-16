import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { data, persist } from './store.js';
import authRoutes from './routes/auth.js';
import aiRoutes from './routes/ai.js';
import projectsRoutes, { templatesRouter } from './routes/projects.js';
import hostingRoutes from './routes/hosting.js';
import { publicUser } from './store.js';
import { currentUser } from './auth.js';
import { platformAiAvailable } from './ai/engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 8080;
const HOST = '0.0.0.0';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // The trusted /preview-frame/ wrapper is the only document allowed inside
  // an iframe. Generated preview code lives in a nested opaque data-URL frame
  // and must never be able to navigate itself to application pages, API
  // responses or another preview document on the application origin.
  if (
    req.method === 'GET' &&
    req.headers['sec-fetch-dest'] === 'iframe' &&
    !req.path.startsWith('/preview-frame/')
  ) {
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    return res.status(403).type('text/plain').send('This resource cannot be framed.');
  }
  next();
});

app.use(express.json({ limit: '3mb' }));

// Lightweight request log without secrets.
app.use((req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/preview') || req.path.startsWith('/p/')) {
    const started = Date.now();
    res.on('finish', () => {
      if (req.path !== '/api/health') {
        console.log(`${req.method} ${req.path.replace(/\/[a-f0-9]{20,}/g, '/:id')} ${res.statusCode} ${Date.now() - started}ms`);
      }
    });
  }
  next();
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'builderai', time: Date.now() });
});

app.get('/api/config', (req, res) => {
  const user = currentUser(req);
  res.json({
    googleAuth: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    user: user ? publicUser(user) : null,
    platformAi: platformAiAvailable(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api', templatesRouter);
app.use('/api/projects', projectsRoutes);
app.use(hostingRoutes);

// Unknown API routes return JSON, never the SPA shell.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found.' });
});

// ------------------------------------------------------------------ client

const CLIENT_DIST = path.join(ROOT, 'client', 'dist');
const hasClient = fs.existsSync(path.join(CLIENT_DIST, 'index.html'));

if (hasClient) {
  app.use(
    express.static(CLIENT_DIST, {
      index: false,
      setHeaders(res, filePath) {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    })
  );
  app.get(/^(?!\/(api|preview|p\/)).*/, (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'");
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
} else {
  app.get(/^(?!\/(api|preview|p\/)).*/, (req, res) => {
    res.status(200).type('text/html').send(
      '<!doctype html><meta charset="utf-8"><title>BuilderAI</title><body style="font-family:system-ui;background:#090b14;color:#f7f8ff;padding:40px"><h1>BuilderAI</h1><p>Client bundle not built yet. Run <code>npm run build</code>.</p></body>'
    );
  });
}

// Express 5 error handler.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error('Unhandled error:', err.message);
  if (req.path.startsWith('/api')) {
    return res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server.' : err.message || 'Request failed.' });
  }
  res.status(status).type('text/plain').send(status >= 500 ? 'Server error' : err.message || 'Request failed');
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason?.message || reason);
});

const server = app.listen(PORT, HOST, () => {
  // Touch the store so the data directory is created early.
  data.meta = data.meta || {};
  persist();
  console.log(`BuilderAI server listening on http://${HOST}:${PORT} (client built: ${hasClient})`);
});

server.on('error', (err) => {
  console.error('Server failed to start:', err.message);
  process.exit(1);
});

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  });
}
