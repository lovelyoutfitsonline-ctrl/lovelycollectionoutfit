const { rateLimit } = require('express-rate-limit');

const isTestEnv = () => process.env.NODE_ENV === 'test';

const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 400,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) =>
    isTestEnv() ||
    req.path === '/health' ||
    req.path === '/webhook' ||
    req.path === '/payments/webhook' ||
    req.path.endsWith('/stream') ||
    req.path.endsWith('/zoom'),
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many requests. Please slow down and try again shortly.',
  },
});

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTestEnv,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    error: 'Too many payment requests. Please wait a few minutes and try again.',
  },
});

const feedbackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTestEnv,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many feedback submissions. Please try again later.',
  },
});

const mediaUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTestEnv,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many media upload requests. Please wait a few minutes and try again.',
  },
});

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTestEnv,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many login attempts. Please try again later.',
  },
});

module.exports = {
  globalApiLimiter,
  paymentLimiter,
  feedbackLimiter,
  mediaUploadLimiter,
  adminLoginLimiter,
};
