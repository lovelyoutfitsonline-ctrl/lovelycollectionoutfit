const jwt = require('jsonwebtoken');
const User = require('../models/User');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'lovely_outfits_default_jwt_secret';
}

function signCustomerToken(user) {
  return jwt.sign(
    {
      role: 'customer',
      userId: String(user._id),
      username: user.username,
    },
    getJwtSecret(),
    { expiresIn: '30d' }
  );
}

function extractBearerToken(req) {
  const authHeader = req.headers.authorization || req.headers.Authorization || '';
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

async function requireCustomerAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ message: 'Please sign in to continue.' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || !decoded.userId) {
      return res.status(401).json({ message: 'Invalid session token.' });
    }

    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({ message: 'Account not found. Please sign in again.' });
    }

    req.customer = user;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Session expired. Please sign in again.' });
  }
}

async function optionalCustomerAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) return next();

    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded && decoded.userId) {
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
  requireCustomerAuth,
  optionalCustomerAuth,
};
