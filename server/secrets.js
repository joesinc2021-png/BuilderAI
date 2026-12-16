import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { dataDir } from './store.js';

let cachedSecret = null;

/**
 * Server-side secret used to encrypt stored AI provider keys.
 * Comes from BUILDERAI_SECRET when provided, otherwise a generated key file
 * inside the data directory (never committed, never sent to the browser).
 */
export function appSecret() {
  if (cachedSecret) return cachedSecret;
  const fromEnv = process.env.BUILDERAI_SECRET || process.env.APP_SECRET || '';
  if (fromEnv && fromEnv.length >= 16) {
    cachedSecret = crypto.createHash('sha256').update(fromEnv).digest();
    return cachedSecret;
  }
  const keyFile = path.join(dataDir, 'secret.key');
  try {
    const existing = fs.readFileSync(keyFile, 'utf8').trim();
    if (existing.length >= 32) {
      cachedSecret = Buffer.from(existing, 'hex');
      return cachedSecret;
    }
  } catch { /* generate below */ }
  const generated = crypto.randomBytes(32);
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(keyFile, generated.toString('hex'), { mode: 0o600 });
  } catch (err) {
    console.error('[secrets] could not persist secret key:', err.message);
  }
  cachedSecret = generated;
  return cachedSecret;
}

export function encryptSecret(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', appSecret(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${enc.toString('base64url')}`;
}

export function decryptSecret(payload) {
  if (!payload || typeof payload !== 'string') return '';
  const parts = payload.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') return '';
  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      appSecret(),
      Buffer.from(parts[1], 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(parts[2], 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(parts[3], 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    return '';
  }
}

export function maskKey(key) {
  if (!key) return '';
  const s = String(key);
  if (s.length <= 8) return '••••';
  return `${s.slice(0, 3)}••••${s.slice(-4)}`;
}

// ---- passwords (scrypt, no native dependencies) ----

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function verifyPassword(password, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const [scheme, saltHex, hashHex] = stored.split('$');
  if (scheme !== 'scrypt' || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(String(password), Buffer.from(saltHex, 'hex'), expected.length);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}
