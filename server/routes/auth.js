import express from 'express';
import crypto from 'node:crypto';
import { data, newId, persist, findUserByEmail, findUserById, publicUser } from '../store.js';
import {
  createSession,
  destroySession,
  currentUser,
  requireAuth,
  validateEmail,
  validatePassword,
  rateLimitCheck,
  parseCookies,
} from '../auth.js';
import { hashPassword, verifyPassword } from '../secrets.js';
import { mailConfigured, sendResetCode } from '../mail.js';
import { engineSummary } from '../ai/engine.js';

const router = express.Router();

const AVATAR_COLORS = ['#8157FF', '#4B9DFF', '#2FD18B', '#FF7A59', '#FFC857', '#E879F9', '#38BDF8', '#F472B6'];

function clientIp(req) {
  return (req.ip || req.socket?.remoteAddress || 'unknown').toString();
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

router.post('/signup', (req, res) => {
  const { name, email, password } = req.body || {};
  const cleanEmail = normalizeEmail(email);
  if (!validateEmail(cleanEmail)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (String(name || '').trim().length > 80) return res.status(400).json({ error: 'Name is too long.' });
  const pwError = validatePassword(password);
  if (pwError) return res.status(400).json({ error: pwError });
  if (!rateLimitCheck(`signup:${clientIp(req)}`, 12, 60 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many sign-up attempts. Please try again later.' });
  }
  if (findUserByEmail(cleanEmail)) {
    return res.status(409).json({ error: 'An account with that email already exists. Try signing in instead.' });
  }
  const now = Date.now();
  const user = {
    id: newId(12),
    email: cleanEmail,
    name: String(name || '').trim() || cleanEmail.split('@')[0],
    passwordHash: hashPassword(password),
    provider: 'password',
    avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    createdAt: now,
    aiConfig: null,
    settings: {},
  };
  data.users.push(user);
  persist();
  createSession(req, res, user.id);
  res.status(201).json({ user: publicUser(user), engine: engineSummary(user) });
});

router.post('/signin', (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = normalizeEmail(email);
  const ip = clientIp(req);
  if (!rateLimitCheck(`signin:${ip}:${cleanEmail}`, 10, 10 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes and try again.' });
  }
  const user = findUserByEmail(cleanEmail);
  if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }
  createSession(req, res, user.id);
  res.json({ user: publicUser(user), engine: engineSummary(user) });
});

router.post('/signout', (req, res) => {
  destroySession(req, res);
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });
  res.json({ user: publicUser(user), engine: engineSummary(user) });
});

router.patch('/profile', requireAuth, (req, res) => {
  const { name, avatarColor } = req.body || {};
  if (name !== undefined) {
    const clean = String(name).trim();
    if (!clean) return res.status(400).json({ error: 'Name cannot be empty.' });
    if (clean.length > 80) return res.status(400).json({ error: 'Name is too long.' });
    req.user.name = clean;
  }
  if (avatarColor !== undefined) {
    if (!/^#[0-9a-fA-F]{6}$/.test(String(avatarColor))) return res.status(400).json({ error: 'Invalid colour value.' });
    req.user.avatarColor = avatarColor;
  }
  persist();
  res.json({ user: publicUser(req.user) });
});

router.post('/password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (req.user.passwordHash && !verifyPassword(currentPassword, req.user.passwordHash)) {
    return res.status(400).json({ error: 'Your current password is incorrect.' });
  }
  const pwError = validatePassword(newPassword);
  if (pwError) return res.status(400).json({ error: pwError });
  req.user.passwordHash = hashPassword(newPassword);
  // Invalidate every other session for this account.
  const token = parseCookies(req).builderai_session;
  data.sessions = data.sessions.filter((s) => s.userId !== req.user.id || s.token === token);
  persist();
  res.json({ ok: true });
});

router.post('/forgot', async (req, res) => {
  const cleanEmail = normalizeEmail(req.body?.email);
  if (!validateEmail(cleanEmail)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (!rateLimitCheck(`forgot:${clientIp(req)}:${cleanEmail}`, 5, 15 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many reset requests. Please wait a few minutes.' });
  }
  const generic = {
    ok: true,
    mailConfigured: mailConfigured(),
    message: mailConfigured()
      ? 'If that email has an account, we have sent a 6-digit reset code. It expires in 30 minutes.'
      : 'If that email has an account, a reset code was generated. This server does not have email delivery configured, so the code was written to the server log for the administrator.',
  };
  const user = findUserByEmail(cleanEmail);
  if (!user) return res.json(generic);
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  data.passwordResets = data.passwordResets.filter((r) => r.userId !== user.id);
  data.passwordResets.push({
    id: newId(8),
    userId: user.id,
    codeHash: crypto.createHash('sha256').update(`${code}:${user.id}`).digest('hex'),
    attempts: 0,
    expiresAt: Date.now() + 30 * 60 * 1000,
  });
  persist();
  const delivery = await sendResetCode(user, code);
  res.json({ ...generic, mailConfigured: mailConfigured(), delivery: delivery.channel });
});

router.post('/reset', (req, res) => {
  const cleanEmail = normalizeEmail(req.body?.email);
  const code = String(req.body?.code || '').trim();
  const password = req.body?.password;
  if (!validateEmail(cleanEmail)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Enter the 6-digit reset code.' });
  const pwError = validatePassword(password);
  if (pwError) return res.status(400).json({ error: pwError });
  if (!rateLimitCheck(`reset:${clientIp(req)}:${cleanEmail}`, 10, 15 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
  }
  const user = findUserByEmail(cleanEmail);
  const record = user ? data.passwordResets.find((r) => r.userId === user.id) : null;
  if (!user || !record || record.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'That reset code is invalid or has expired. Request a new one.' });
  }
  const expected = crypto.createHash('sha256').update(`${code}:${user.id}`).digest('hex');
  if (record.attempts >= 5 || record.codeHash !== expected) {
    record.attempts += 1;
    if (record.attempts >= 5) data.passwordResets = data.passwordResets.filter((r) => r.id !== record.id);
    persist();
    return res.status(400).json({ error: 'That reset code is incorrect.' });
  }
  user.passwordHash = hashPassword(password);
  data.passwordResets = data.passwordResets.filter((r) => r.userId !== user.id);
  data.sessions = data.sessions.filter((s) => s.userId !== user.id);
  persist();
  createSession(req, res, user.id);
  res.json({ ok: true, user: publicUser(user), engine: engineSummary(user), message: 'Password updated. You are signed in.' });
});

// ---------------------------------------------------------------- Google OAuth (optional)

function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

router.get('/google', (req, res) => {
  if (!googleConfigured()) {
    return res.redirect('/login?oauth=unavailable');
  }
  const state = crypto.randomBytes(16).toString('hex');
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const redirectUri = `${proto}://${req.get('host')}/api/auth/google/callback`;
  res.setHeader('Set-Cookie', `builderai_oauth_state=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600`);
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('prompt', 'select_account');
  res.redirect(url.toString());
});

router.get('/google/callback', async (req, res) => {
  const fail = (reason) => res.redirect(`/login?oauth=${encodeURIComponent(reason)}`);
  if (!googleConfigured()) return fail('unavailable');
  const { code, state } = req.query;
  const expectedState = parseCookies(req).builderai_oauth_state;
  if (!code || !state || !expectedState || state !== expectedState) return fail('state');
  try {
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const redirectUri = `${proto}://${req.get('host')}/api/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) return fail('token');
    const tokens = await tokenRes.json();
    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!infoRes.ok) return fail('profile');
    const profile = await infoRes.json();
    const email = normalizeEmail(profile.email);
    if (!validateEmail(email) || !profile.email_verified) return fail('email');
    let user = findUserByEmail(email);
    if (!user) {
      user = {
        id: newId(12),
        email,
        name: String(profile.name || email.split('@')[0]).slice(0, 80),
        passwordHash: null,
        provider: 'google',
        avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
        createdAt: Date.now(),
        aiConfig: null,
        settings: {},
      };
      data.users.push(user);
      persist();
    }
    res.setHeader('Set-Cookie', 'builderai_oauth_state=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    createSession(req, res, user.id);
    res.redirect('/dashboard');
  } catch (err) {
    console.error('[oauth] Google sign-in failed:', err.message);
    fail('network');
  }
});

// ---------------------------------------------------------------- account deletion

router.delete('/account', requireAuth, (req, res) => {
  const { password } = req.body || {};
  if (req.user.passwordHash && !verifyPassword(password || '', req.user.passwordHash)) {
    return res.status(400).json({ error: 'Enter your current password to confirm account deletion.' });
  }
  const userId = req.user.id;
  data.projects = data.projects.filter((p) => p.userId !== userId);
  data.sessions = data.sessions.filter((s) => s.userId !== userId);
  data.passwordResets = data.passwordResets.filter((r) => r.userId !== userId);
  data.users = data.users.filter((u) => u.id !== userId);
  persist();
  destroySession(req, res);
  res.json({ ok: true });
});

export default router;
