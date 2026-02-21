import Redis from 'ioredis';
import { config } from './env.js';
import { logger } from '../middleware/logger.js';

let redis;

try {
  redis = new Redis({
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,             // Don't connect eagerly on import
    retryStrategy: (times) => {
      if (times > 3) {
        logger.warn('Redis not available — BullMQ queue features disabled');
        return null;               // Stop retrying
      }
      return Math.min(times * 200, 2000);
    },
  });

  redis.on('error', (err) => {
    // Log once, don't crash the whole process
    if (err.code !== 'ECONNREFUSED') {
      logger.error('Redis connection error', { error: err.message });
    }
  });

  redis.on('connect', () => logger.info('Redis connected'));

  // Attempt connection but don't await (non-blocking)
  redis.connect().catch(() => {
    logger.warn('Redis not reachable — handbook generation queue unavailable. Start Redis to enable.');
  });
} catch (err) {
  logger.error('Failed to initialize Redis client', { error: err.message });
}

export { redis };
