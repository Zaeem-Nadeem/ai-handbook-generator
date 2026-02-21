import { embeddingModel } from '../config/gemini.js';
import { estimateTokens, calculateCost } from '../utils/tokenEstimator.js';
import { retryWithBackoff } from '../utils/retryHelper.js';
import { logger } from '../middleware/logger.js';

/**
 * Generate embedding for text using Gemini text-embedding-004
 */
export const generateEmbedding = async (text) => {
  try {
    const result = await retryWithBackoff(async () => {
      // For text-embedding-004, use embedContent with proper format
      const response = await embeddingModel.embedContent({
        content: { parts: [{ text }] },
        taskType: 'RETRIEVAL_DOCUMENT',
      });
      return response;
    });
    
    // Extract embedding array from response
    const embedding = result.embedding?.values || result.embedding || [];
    const inputTokens = estimateTokens(text);
    const cost = calculateCost('text-embedding-004', inputTokens);
    
    logger.info('Embedding generated', {
      textLength: text.length,
      embeddingLength: embedding.length,
      inputTokens,
      cost,
    });
    
    return {
      embedding,
      inputTokens,
      cost,
    };
  } catch (error) {
    logger.error('Embedding generation failed', { error: error.message });
    throw new Error(`Failed to generate embedding: ${error.message}`);
  }
};

/**
 * Generate embeddings for multiple texts in batch
 */
export const generateEmbeddingsBatch = async (texts) => {
  const results = [];
  
  for (const text of texts) {
    try {
      const result = await generateEmbedding(text);
      results.push(result);
    } catch (error) {
      logger.error('Batch embedding failed for one item', { error: error.message });
      results.push(null); // Continue with other items
    }
  }
  
  return results;
};
