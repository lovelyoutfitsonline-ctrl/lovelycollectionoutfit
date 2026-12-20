const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const SHA256_PREFIX = 'sha256:';
const ENC_PREFIX = 'aes256gcm-sha256:';

/**
 * Derives a 256-bit (32-byte) encryption key using SHA-256 from server secret env var.
 */
function getSha256Key() {
  const secret =
    process.env.PASSWORD_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'lovely_outfits_default_sha256_key';
  return crypto.createHash('sha256').update(String(secret), 'utf8').digest();
}

/**
 * Generates a salted SHA-256 digest: "sha256:<saltHex>:<digestHex>".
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
 * Verifies a plaintext password against a salted SHA-256 digest in constant time.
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
 * Encrypts a password with AES-256-GCM using a SHA-256 derived 256-bit key.
 * Output format: "aes256gcm-sha256:<ivHex>:<authTagHex>:<cipherHex>"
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

/**
 * Decrypts a password previously encrypted by encryptPassword() using the SHA-256 derived key.
 */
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
 * Verifies a password against SHA-256 hash, SHA-256 keyed AES-256-GCM ciphertext, or legacy bcrypt.
 */
async function verifyStoredPassword(plainPassword, { passwordHash = '', passwordEncrypted = '' } = {}) {
  const candidate = String(plainPassword || '');
  if (!candidate) return false;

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
  SHA256_PREFIX,
  ENC_PREFIX,
  hashPasswordSha256,
  verifyPasswordSha256,
  encryptPassword,
  decryptPassword,
  verifyStoredPassword,
};
