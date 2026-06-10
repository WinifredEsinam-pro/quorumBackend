const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const createRateLimiter = (windowMs, max, message) => {
  return rateLimit({
    windowMs,
    max,
    message: {
      success: false,
      message: message || 'Too many requests, please try again later.',
    },
    standardHeaders: true,
    legacyHeaders: false,
  });
};

// General API rate limiter
const generalLimiter = createRateLimiter(
  env.RATE_LIMIT.windowMs,
  env.RATE_LIMIT.max,
  'Too many requests from this IP, please try again later.'
);

// Auth rate limiter (stricter)
const authLimiter = createRateLimiter(
  15 * 60 * 1000, // 15 minutes
  5, // 5 requests
  'Too many authentication attempts, please try again after 15 minutes.'
);

// Voting rate limiter
const votingLimiter = createRateLimiter(
  60 * 1000, // 1 minute
  30, // 30 votes per minute
  'Vote rate limit exceeded. Please slow down.'
);

// Wallet funding rate limiter
const fundingLimiter = createRateLimiter(
  60 * 1000, // 1 minute
  5, // 5 funding attempts per minute
  'Too many funding attempts. Please try again later.'
);

module.exports = {
  generalLimiter,
  authLimiter,
  votingLimiter,
  fundingLimiter,
};