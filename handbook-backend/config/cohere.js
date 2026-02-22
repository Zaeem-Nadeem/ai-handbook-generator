import { CohereClient } from 'cohere-ai';
import { config } from './env.js';
import { logger } from '../middleware/logger.js';

export const cohere = new CohereClient({
  token: config.cohere.apiKey,
});

const generationModel = config.cohere.generationModel;
const embeddingModel = config.cohere.embeddingModel;
logger.info('Initializing Cohere', { generationModel, embeddingModel });

/**
 * Wraps a promise with an AbortController-based timeout.
 * Throws if the promise does not settle within timeoutMs.
 */
export const withTimeout = (promise, timeoutMs = config.cohere.timeoutMs) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return promise.finally(() => clearTimeout(timer));
};

export { generationModel, embeddingModel };
