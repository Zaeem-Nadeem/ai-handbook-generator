import NodeCache from 'node-cache';
import { config } from './env.js';

// Cache for RAG chunks - TTL of 1 hour
export const chunkCache = new NodeCache({
  stdTTL: 3600, // 1 hour
  checkperiod: 600, // Check for expired keys every 10 minutes
  useClones: false,
});
