import pLimit from 'p-limit';
import { embeddingModel } from '../config/gemini.js';
import { config } from '../config/env.js';
import { estimateTokens, calculateCost } from '../utils/tokenEstimator.js';
import { retryWithBackoff } from '../utils/retryHelper.js';
import { logger } from '../middleware/logger.js';

/**
 * Generate embedding for a single text using Gemini text-embedding-004.
 * Uses retryWithBackoff for resilience and extracts embedding.values correctly.
 */
export const generateEmbedding = async (text) => {
  const startTime = Date.now();
  try {
    const result = await retryWithBackoff(
      () =>
        embeddingModel.embedContent({
          content: { parts: [{ text }] },
          taskType: 'RETRIEVAL_DOCUMENT',
          outputDimensionality: 768, // Reduce to 768 to fit within HNSW index limit (2000 max)
        }),
      config.gemini.maxRetries
    );

    // text-embedding-004 returns { embedding: { values: Float32Array } }
    const embedding = result?.embedding?.values ?? [];
    if (embedding.length === 0) {
      throw new Error('Gemini returned an empty embedding vector');
    }

    const inputTokens = estimateTokens(text);
    const cost = calculateCost(config.gemini.embeddingModel, inputTokens);

    if (config.logging.logAiLatency) {
      logger.info('Embedding generated', {
        textLength: text.length,
        embeddingDim: embedding.length,
        inputTokens,
        cost,
        latencyMs: Date.now() - startTime,
      });
    }

    return { embedding: Array.from(embedding), inputTokens, cost };
  } catch (error) {
    logger.error('Embedding generation failed', { error: error.message });
    throw new Error(`Failed to generate embedding: ${error.message}`);
  }
};

/**
 * Generate embeddings for multiple texts using p-limit for controlled parallelism.
 * Concurrency is capped at config.rag.embeddingConcurrency (default 5) to avoid
 * rate limit errors on the Gemini Embedding API.
 */
export const generateEmbeddingsBatch = async (texts) => {
  const limit = pLimit(config.rag.embeddingConcurrency);
  const results = await Promise.all(
    texts.map((text) =>
      limit(async () => {
        try {
          return await generateEmbedding(text);
        } catch (error) {
          logger.error('Batch item embedding failed — skipping', { error: error.message });
          return null;
        }
      })
    )
  );
  return results;
};
