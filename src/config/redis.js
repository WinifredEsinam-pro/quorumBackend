const Redis = require('ioredis');
const logger = require('./logger');
const env = require('./env');

class RedisClient {
  constructor() {
    this.client = null;
  }

  async connect() {
    try {
      this.client = new Redis({
        host: env.REDIS.host,
        port: env.REDIS.port,
        password: env.REDIS.password,
        retryStrategy: (times) => {
          const delay = Math.min(times * 50, 2000);
          return delay;
        },
      });

      this.client.on('connect', () => {
        logger.info('Redis connected successfully');
      });

      this.client.on('error', (error) => {
        logger.error('Redis connection error:', error);
      });

      await this.client.ping();
      return this.client;
    } catch (error) {
      logger.error('Failed to connect to Redis:', error);
      return null;
    }
  }

  async disconnect() {
    if (this.client) {
      await this.client.quit();
      logger.info('Redis disconnected');
    }
  }

  getClient() {
    return this.client;
  }

  async set(key, value, ttlSeconds = null) {
    if (!this.client) return null;
    const stringValue = typeof value === 'object' ? JSON.stringify(value) : value;
    if (ttlSeconds) {
      return await this.client.setex(key, ttlSeconds, stringValue);
    }
    return await this.client.set(key, stringValue);
  }

  async get(key) {
    if (!this.client) return null;
    const value = await this.client.get(key);
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  async del(key) {
    if (!this.client) return null;
    return await this.client.del(key);
  }

  async incr(key) {
    if (!this.client) return null;
    return await this.client.incr(key);
  }

  async expire(key, seconds) {
    if (!this.client) return null;
    return await this.client.expire(key, seconds);
  }
}

module.exports = new RedisClient();