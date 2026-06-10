const crypto = require('crypto');
const redis = require('../config/redis');
const logger = require('../config/logger');

const idempotencyMiddleware = (ttlSeconds = 3600) => {
  return async (req, res, next) => {
    // Skip for GET requests
    if (req.method === 'GET') {
      return next();
    }

    const idempotencyKey = req.headers['idempotency-key'];

    if (!idempotencyKey) {
      return res.status(400).json({
        success: false,
        message: 'Idempotency-Key header is required for this operation',
      });
    }

    const redisClient = redis.getClient();
    if (!redisClient) {
      logger.warn('Redis not available, skipping idempotency check');
      return next();
    }

    const key = `idempotent:${req.user?.id || 'anonymous'}:${idempotencyKey}`;

    try {
      const cachedResponse = await redisClient.get(key);

      if (cachedResponse) {
        logger.info(`Idempotent request detected: ${idempotencyKey}`);
        return res.status(200).json(JSON.parse(cachedResponse));
      }

      // Store the original send function
      const originalSend = res.json;
      
      res.json = function(data) {
        // Cache the response
        redisClient.setex(key, ttlSeconds, JSON.stringify(data))
          .catch(err => logger.error('Failed to cache idempotent response:', err));
        
        originalSend.call(this, data);
      };

      next();
    } catch (error) {
      logger.error('Idempotency middleware error:', error);
      next();
    }
  };
};

module.exports = idempotencyMiddleware;