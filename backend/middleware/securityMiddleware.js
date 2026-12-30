const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

/**
 * Recursively strips MongoDB operator keys (`$...`) and prototype-pollution keys
 * from request bodies and query objects while preserving legitimate data.
 */
function sanitizeValue(value, depth = 0) {
  if (depth > 12 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      if (key.startsWith('$') || key.includes('\0')) continue;
      clean[key] = sanitizeValue(val, depth + 1);
    }
    return clean;
  }
  return value;
}

function sanitizeRequestInput(req, res, next) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeValue(req.query);
  }
  return next();
}

/**
 * Validates that a URL uses strictly http:// or https:// protocol (blocks javascript:, data:, etc.).
 */
function isSafeHttpUrl(raw) {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Sanitizes order trackingLink inputs:
 * - Allows empty string
 * - Allows safe https:// or http:// URLs
 * - Allows plain courier text (e.g. "BlueDart - 123456") while blocking dangerous URI schemes & HTML tags
 */
function sanitizeTrackingLink(raw) {
  if (raw === undefined || raw === null) return '';
  const trimmed = String(raw).trim().slice(0, 500);
  if (!trimmed) return '';
  if (/^\s*(javascript|vbscript|data|file):/i.test(trimmed)) {
    return null; // Explicitly rejected dangerous protocol
  }
  if (/[<>]/.test(trimmed)) {
    return null; // Reject embedded HTML/script tags
  }
  return trimmed;
}

function getAllowedOrigins() {
  const defaults = [
    'https://lovelycollection-frontend.onrender.com',
    'https://lovelycollectionoutfit.onrender.com',
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
  ];

  const envList = String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return new Set([...defaults, ...envList]);
}

function isOriginAllowed(origin) {
  // Requests without Origin header (Flutter mobile app, Razorpay webhooks, server-to-server)
  if (!origin) return true;

  const allowed = getAllowedOrigins();
  if (allowed.has(origin)) return true;

  // Allow local LAN/dev Vite origins in non-production environments
  if (process.env.NODE_ENV !== 'production') {
    if (
      /^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)(:\d+)?$/i.test(
        origin
      )
    ) {
      return true;
    }
  }

  return false;
}

function sendSafeServerError(res, err, fallbackMessage = 'Internal server error.') {
  console.error('[SERVER ERROR]', err?.message || err);
  const status = err?.statusCode && err.statusCode >= 400 && err.statusCode < 600
    ? err.statusCode
    : 500;
  const exposeMessage =
    status < 500 || process.env.NODE_ENV !== 'production'
      ? err?.message || fallbackMessage
      : fallbackMessage;
  return res.status(status).json({ message: exposeMessage });
}

module.exports = {
  sanitizeValue,
  sanitizeRequestInput,
  isSafeHttpUrl,
  sanitizeTrackingLink,
  getAllowedOrigins,
  isOriginAllowed,
  sendSafeServerError,
};
