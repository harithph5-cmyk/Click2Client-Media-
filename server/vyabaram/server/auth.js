'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DATA_DIR } = require('./paths');

const IS_PROD = process.env.NODE_ENV === 'production';
// Admin login stays disabled until VYABARAM_ADMIN_PASSWORD is set on the host.
const ADMIN_PASSWORD = (process.env.VYABARAM_ADMIN_PASSWORD || '').trim();
function persistedSecret() {
  const file = path.join(DATA_DIR, 'session.secret');
  fs.mkdirSync(DATA_DIR, { recursive: true });
  try { fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o600 }); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  return fs.readFileSync(file, 'utf8');
}
const SESSION_SECRET_RAW = process.env.VYABARAM_SESSION_SECRET || persistedSecret();

const SIGNING_KEY = crypto.createHash('sha256').update(SESSION_SECRET_RAW).digest();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function timingSafeMatch(aStr, bStr) {
  const a = Buffer.from(String(aStr || ''));
  const b = Buffer.from(String(bStr || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function createToken(payload, ttlMs = 7 * 24 * 60 * 60 * 1000) {
  const body = { ...payload, iat: Date.now(), exp: Date.now() + ttlMs };
  const encoded = Buffer.from(JSON.stringify(body)).toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_KEY).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', SIGNING_KEY).update(encoded).digest('base64url');
  if (!timingSafeMatch(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearer(req) {
  const auth = String(req.headers.authorization || '');
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

// Simple sliding-window rate limiter for auth endpoints
const rateStore = new Map();
function checkRateLimit(key, maxAttempts = 20, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const entry = rateStore.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + windowMs;
  }
  entry.count += 1;
  rateStore.set(key, entry);
  return entry.count <= maxAttempts;
}

function securityHeaders(isHttps = false) {
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()'
  };
  if (isHttps || IS_PROD) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  return headers;
}

// Wrong-password lockout. Per mobile+IP, so a stranger can't easily lock the owner out; plus a
// higher per-mobile cap against guessing from many IPs.
// ponytail: in memory, cleared on restart and per process; move to the database if the app runs on several.
const LOCK_MS = 15 * 60 * 1000;
const failures = new Map();
const lockKeys = (phone, ip) => [[`${phone}|${ip}`, 3], [`${phone}|*`, 15]];

function isLocked(phone, ip) {
  return lockKeys(phone, ip).some(([key, max]) => {
    const f = failures.get(key);
    if (f && Date.now() > f.until) failures.delete(key);
    return failures.has(key) && f.count >= max;
  });
}

/** Records a wrong password and returns how many tries this device has left. */
function recordFailure(phone, ip) {
  const [left] = lockKeys(phone, ip).map(([key, max]) => {
    const f = failures.get(key) || { count: 0 };
    f.count += 1;
    f.until = Date.now() + LOCK_MS;
    failures.set(key, f);
    return Math.max(0, max - f.count);
  });
  return left;
}

function clearFailures(phone, ip) {
  for (const key of failures.keys()) {
    if (ip ? key === `${phone}|${ip}` || key === `${phone}|*` : key.startsWith(`${phone}|`)) failures.delete(key);
  }
}

// Changes whenever the password does, so a reset signs out every device.
const passwordVersion = (storedHash) => crypto.createHash('sha256').update(String(storedHash)).digest('hex').slice(0, 16);

module.exports = {
  isLocked,
  recordFailure,
  clearFailures,
  passwordVersion,
  IS_PROD,
  ADMIN_PASSWORD,
  hashPassword,
  verifyPassword,
  timingSafeMatch,
  createToken,
  verifyToken,
  extractBearer,
  checkRateLimit,
  securityHeaders
};
