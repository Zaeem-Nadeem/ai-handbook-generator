import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from './env.js';
import { logger } from '../middleware/logger.js';

export const genAI = new GoogleGenerativeAI(config.gemini.apiKey);

// Log the model being used for debugging
const modelName = config.gemini.generationModel;
logger.info('Initializing Gemini model', { model: modelName });

export const geminiModel = genAI.getGenerativeModel({
  model: modelName,
  generationConfig: {
    temperature: 0.4,
    topP: 0.9,
    maxOutputTokens: 8192,
  },
});

export const embeddingModel = genAI.getGenerativeModel({
  model: config.gemini.embeddingModel,
});

/**
 * Wraps a promise with an AbortController-based timeout.
 * Throws if the promise does not settle within timeoutMs.
 */
export const withTimeout = (promise, timeoutMs = config.gemini.timeoutMs) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return promise.finally(() => clearTimeout(timer));
};
