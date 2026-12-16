import crypto from 'node:crypto';
import { data, newId, persist, findUserById } from './store.js';

const COOKIE_NAME = 'builderai_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

export function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

function cookieAttrs(req) {
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secure ? '; Secure' : ''}`;
}

export function createSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  data.sessions = data.sessions.filter((s) => s.expiresAt > now);
  data.sessions.push({ token, userId, createdAt: now, expiresAt: now + SESSION_TTL_MS });
  persist();
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(token)}; ${cookieAttrs(req)}`);
  return token;
}

export function destroySession(req, res) {
  const token = parseCookies(req)[COOKIE_NAME];
  if (token) {
    data.sessions = data.sessions.filter((s) => s.token !== token);
    persist();
  }
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export function currentUser(req) {
  const token = parseCookies(req)[COOKIE_NAME];
  if (!token) return null;
  const session = data.sessions.find((s) => s.token === token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    data.sessions = data.sessions.filter((s) => s.token !== token);
    persist();
    return null;
  }
  return findUserById(session.userId);
}

export function requireAuth(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });
  req.user = user;
  next();
}

export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

export function validatePassword(password) {
  const p = String(password || '');
  if (p.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) return 'Password must include at least one letter and one number.';
  if (p.length > 200) return 'Password is too long.';
  return null;
}

export function rateLimitCheck(key, limit, windowMs) {
  const now = Date.now();
  data.usage = data.usage.filter((u) => u.at > now - 1000 * 60 * 60 * 24);
  const hits = data.usage.filter((u) => u.key === key && u.at > now - windowMs);
  if (hits.length >= limit) return false;
  data.usage.push({ id: newId(6), key, at: now });
  persist();
  return true;
}

export function publicSessionUser(user) {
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
