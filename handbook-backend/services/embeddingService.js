import pLimit from 'p-limit';
import { cohere, embeddingModel } from '../config/cohere.js';
import { config } from '../config/env.js';
import { estimateTokens, calculateCost } from '../utils/tokenEstimator.js';
import { retryWithBackoff } from '../utils/retryHelper.js';
import { logger } from '../middleware/logger.js';

/**
 * Generate embedding for a single text using Cohere embed-multilingual-v2.0 (768 dims).
 * Uses retryWithBackoff for resilience.
 * For RAG: use inputType 'search_query' when embedding the user query, 'search_document' when indexing chunks.
 */
export const generateEmbedding = async (text, inputType = 'search_document') => {
  const startTime = Date.now();
  try {
    const result = await retryWithBackoff(
      () =>
        cohere.embed({
          model: embeddingModel,
          inputType,
          texts: [text],
        }),
      config.cohere.maxRetries
    );

    const embedding = result?.embeddings?.[0] ?? [];
    if (embedding.length === 0) {
      throw new Error('Cohere returned an empty embedding vector');
    }

    const inputTokens = estimateTokens(text);
    const cost = calculateCost(embeddingModel, inputTokens);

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
 * Concurrency is capped at config.rag.embeddingConcurrency to avoid rate limits.
 * Uses inputType 'search_document' for indexing chunks.
 */
export const generateEmbeddingsBatch = async (texts) => {
  const limit = pLimit(config.rag.embeddingConcurrency);
  const results = await Promise.all(
    texts.map((text) =>
      limit(async () => {
        try {
          return await generateEmbedding(text, 'search_document');
        } catch (error) {
          logger.error('Batch item embedding failed — skipping', { error: error.message });
          return null;
        }
      })
    )
  );
  return results;
};
