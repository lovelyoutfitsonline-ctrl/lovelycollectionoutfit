const crypto = require('crypto');
const jwt = require('jsonwebtoken');

function safeCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getAdminKey() {
  return (process.env.ADMIN_API_KEY || '').trim();
}

function getJwtSecret() {
  return (process.env.JWT_SECRET || '').trim();
}

function requireAdminAuth(req, res, next) {
  const configuredKey = getAdminKey();
  const jwtSecret = getJwtSecret();

  if (!configuredKey && !jwtSecret) {
    return res.status(503).json({
      success: false,
      message: 'Admin authentication is not configured on the server. Set ADMIN_API_KEY and JWT_SECRET in .env.',
    });
  }

  // 1. Check X-Admin-Key header
  const providedKey = (req.headers['x-admin-key'] || '').trim();
  if (providedKey && configuredKey && safeCompare(providedKey, configuredKey)) {
    req.admin = { authenticatedVia: 'api_key', role: 'admin' };
    return next();
  }

  // 2. Check Authorization: Bearer <token>
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (!jwtSecret) {
      return res.status(503).json({ success: false, message: 'JWT_SECRET is not configured.' });
    }
    try {
      const decoded = jwt.verify(token, jwtSecret);
      if (decoded && decoded.role === 'admin') {
        req.admin = { authenticatedVia: 'jwt', role: 'admin', sub: decoded.sub || 'admin' };
        return next();
      }
      return res.status(403).json({ success: false, message: 'Forbidden: admin privileges required.' });
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Invalid or expired admin token.' });
    }
  }

  return res.status(401).json({
    success: false,
    message: 'Admin authentication required. Provide a valid Bearer token or X-Admin-Key header.',
  });
}

function issueAdminToken(req, res) {
  const configuredKey = getAdminKey();
  const jwtSecret = getJwtSecret();

  if (!configuredKey) {
    return res.status(503).json({
      success: false,
      message: 'ADMIN_API_KEY is not configured on the server.',
    });
  }
  if (!jwtSecret) {
    return res.status(503).json({
      success: false,
      message: 'JWT_SECRET is not configured on the server.',
    });
  }

  const submittedKey = String(req.body?.adminKey || req.body?.password || '').trim();
  if (!submittedKey || !safeCompare(submittedKey, configuredKey)) {
    return res.status(401).json({
      success: false,
      message: 'Invalid admin key.',
    });
  }

  const token = jwt.sign({ role: 'admin', sub: 'store-admin' }, jwtSecret, {
    expiresIn: '12h',
  });

  return res.json({
    success: true,
    token,
    expiresIn: '12h',
  });
}

module.exports = {
  requireAdminAuth,
  issueAdminToken,
};
