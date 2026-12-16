import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'builderai.json');

const emptyState = () => ({
  users: [],
  sessions: [],
  projects: [],
  passwordResets: [],
  usage: [],
  aiUsage: [],
  meta: {},
});

function loadState() {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    const merged = { ...emptyState(), ...parsed };
    for (const key of ['users', 'sessions', 'projects', 'passwordResets', 'usage', 'aiUsage']) {
      if (!Array.isArray(merged[key])) merged[key] = [];
    }
    return merged;
  } catch {
    return emptyState();
  }
}

// In-memory document store backed by an atomically-written JSON file.
// Single-process, synchronous mutations, debounced durable writes.
export const data = loadState();

let timer = null;

export function flush() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data));
    fs.renameSync(tmp, DB_FILE);
  } catch (err) {
    console.error('[store] failed to persist data:', err.message);
  }
}

export function persist() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    flush();
  }, 120);
}

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    flush();
    process.exit(0);
  });
}

export function newId(bytes = 10) {
  return crypto.randomBytes(bytes).toString('hex');
}

export const dataDir = DATA_DIR;

export function findUserByEmail(email) {
  const needle = String(email || '').trim().toLowerCase();
  return data.users.find((u) => u.email === needle) || null;
}

export function findUserById(id) {
  return data.users.find((u) => u.id === id) || null;
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarColor: user.avatarColor || '#8157FF',
    createdAt: user.createdAt,
    provider: user.provider || 'password',
    hasPassword: Boolean(user.passwordHash),
  };
}
