const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const PBKDF2_PREFIX = 'pbkdf2_sha256:';
const PBKDF2_ITERATIONS = 310000;
const PBKDF2_KEYLEN = 32;
const SHA256_PREFIX = 'sha256:';
const ENC_PREFIX = 'aes256gcm-sha256:';

/**
 * Derives a 256-bit (32-byte) encryption key using SHA-256 strictly from server env vars.
 * Never falls back to a hardcoded default secret.
 */
function getSha256Key() {
  const secret = (
    process.env.PASSWORD_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    ''
  ).trim();
  if (!secret) {
    throw new Error('PASSWORD_ENCRYPTION_KEY or JWT_SECRET must be configured in environment variables.');
  }
  return crypto.createHash('sha256').update(secret, 'utf8').digest();
}

/**
 * Generates an OWASP-recommended salted PBKDF2-HMAC-SHA256 hash:
 * "pbkdf2_sha256:<iterations>:<saltHex>:<derivedHex>"
 */
function hashPasswordPbkdf2(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto
    .pbkdf2Sync(String(plainPassword), salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, 'sha256')
    .toString('hex');
  return `${PBKDF2_PREFIX}${PBKDF2_ITERATIONS}:${salt}:${derived}`;
}

/**
 * Constant-time verification against PBKDF2-HMAC-SHA256 hash.
 */
function verifyPasswordPbkdf2(plainPassword, storedHash) {
  if (!storedHash || !String(storedHash).startsWith(PBKDF2_PREFIX)) return false;
  const parts = String(storedHash).slice(PBKDF2_PREFIX.length).split(':');
  if (parts.length !== 3) return false;

  const iterations = parseInt(parts[0], 10);
  const salt = parts[1];
  const expectedHex = parts[2];
  if (!iterations || iterations < 10000 || !salt || !expectedHex) return false;

  const computedHex = crypto
    .pbkdf2Sync(String(plainPassword), salt, iterations, PBKDF2_KEYLEN, 'sha256')
    .toString('hex');

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const computedBuf = Buffer.from(computedHex, 'hex');
  if (expectedBuf.length !== computedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, computedBuf);
}

/**
 * Legacy helper: generates a salted single-pass SHA-256 digest (retained only for compatibility).
 */
function hashPasswordSha256(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const digest = crypto
    .createHash('sha256')
    .update(`${salt}:${String(plainPassword)}`, 'utf8')
    .digest('hex');
  return `${SHA256_PREFIX}${salt}:${digest}`;
}

/**
 * Verifies a plaintext password against a legacy salted SHA-256 digest in constant time.
 */
function verifyPasswordSha256(plainPassword, storedHash) {
  if (!storedHash || !String(storedHash).startsWith(SHA256_PREFIX)) return false;
  const parts = String(storedHash).slice(SHA256_PREFIX.length).split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const computedHex = crypto
    .createHash('sha256')
    .update(`${salt}:${String(plainPassword)}`, 'utf8')
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const computedBuf = Buffer.from(computedHex, 'hex');
  if (expectedBuf.length !== computedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, computedBuf);
}

/**
 * Legacy AES-256-GCM encryption helper (retained for decrypting/verifying legacy records).
 */
function encryptPassword(plainPassword) {
  const key = getSha256Key();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(String(plainPassword), 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptPassword(encryptedPayload) {
  if (!encryptedPayload || !String(encryptedPayload).startsWith(ENC_PREFIX)) {
    throw new Error('Invalid encrypted password format');
  }
  const parts = String(encryptedPayload).slice(ENC_PREFIX.length).split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted password payload');
  }

  const [ivHex, authTagHex, cipherHex] = parts;
  const key = getSha256Key();
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const ciphertext = Buffer.from(cipherHex, 'hex');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

/**
 * Verifies a password against PBKDF2-HMAC-SHA256 (preferred), legacy salted SHA-256,
 * legacy AES-256-GCM ciphertext, or legacy bcrypt.
 */
async function verifyStoredPassword(plainPassword, { passwordHash = '', passwordEncrypted = '' } = {}) {
  const candidate = String(plainPassword || '');
  if (!candidate) return false;

  if (passwordHash && String(passwordHash).startsWith(PBKDF2_PREFIX)) {
    return verifyPasswordPbkdf2(candidate, passwordHash);
  }

  if (passwordHash && String(passwordHash).startsWith(SHA256_PREFIX)) {
    return verifyPasswordSha256(candidate, passwordHash);
  }

  if (passwordEncrypted && String(passwordEncrypted).startsWith(ENC_PREFIX)) {
    try {
      const decrypted = decryptPassword(passwordEncrypted);
      const a = Buffer.from(decrypted, 'utf8');
      const b = Buffer.from(candidate, 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }

  if (passwordHash && (String(passwordHash).startsWith('$2a$') || String(passwordHash).startsWith('$2b$'))) {
    return bcrypt.compare(candidate, passwordHash);
  }

  return false;
}

module.exports = {
  PBKDF2_PREFIX,
  SHA256_PREFIX,
  ENC_PREFIX,
  hashPasswordPbkdf2,
  verifyPasswordPbkdf2,
  hashPasswordSha256,
  verifyPasswordSha256,
  encryptPassword,
  decryptPassword,
  verifyStoredPassword,
};
