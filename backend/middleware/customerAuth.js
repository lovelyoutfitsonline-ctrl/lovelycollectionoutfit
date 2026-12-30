const jwt = require('jsonwebtoken');
const User = require('../models/User');

function getJwtSecret() {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (!secret) {
    const err = new Error('JWT_SECRET is not configured on the server.');
    err.statusCode = 503;
    throw err;
  }
  return secret;
}

function signCustomerToken(user) {
  return jwt.sign(
    {
      role: 'customer',
      userId: String(user._id),
      username: user.username,
    },
    getJwtSecret(),
    { expiresIn: '14d' }
  );
}

function extractBearerToken(req) {
  const authHeader = req.headers.authorization || req.headers.Authorization || '';
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function verifyAnyJwtToken(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    return jwt.verify(token.trim(), getJwtSecret());
  } catch {
    return null;
  }
}

async function requireCustomerAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ message: 'Please sign in to continue.' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || !decoded.userId || (decoded.role && decoded.role !== 'customer')) {
      return res.status(401).json({ message: 'Invalid session token.' });
    }

    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({ message: 'Account not found. Please sign in again.' });
    }

    req.customer = user;
    return next();
  } catch (err) {
    if (err && err.statusCode === 503) {
      return res.status(503).json({ message: 'Authentication service is not configured.' });
    }
    return res.status(401).json({ message: 'Session expired. Please sign in again.' });
  }
}

async function optionalCustomerAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) return next();

    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded && decoded.userId && (!decoded.role || decoded.role === 'customer')) {
      const user = await User.findById(decoded.userId);
      if (user) {
        req.customer = user;
      }
    }
  } catch (_) {
    // Ignore invalid/expired token on optional routes
  }
  return next();
}

module.exports = {
  signCustomerToken,
  extractBearerToken,
  verifyAnyJwtToken,
  requireCustomerAuth,
  optionalCustomerAuth,
};
