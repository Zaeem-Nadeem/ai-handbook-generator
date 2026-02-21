import { supabase } from '../config/supabase.js';
import { config } from '../config/env.js';
import { generateEmbedding } from './embeddingService.js';
import { chunkCache } from '../config/cache.js';
import { estimateTokens } from '../utils/tokenEstimator.js';
import { logger } from '../middleware/logger.js';

/**
 * Trim retrieved chunks to stay within a token budget.
 * Prevents Gemini context-window overflow for large retrievals.
 */
const trimChunksByBudget = (chunks, maxTokens = 6000) => {
  let total = 0;
  return chunks.filter((chunk) => {
    const tokens = estimateTokens(chunk.content);
    if (total + tokens <= maxTokens) {
      total += tokens;
      return true;
    }
    return false;
  });
};

/**
 * Find relevant chunks using HNSW vector similarity search in Supabase.
 * Uses node-cache to avoid re-embedding identical queries.
 * Uses the safer `filter_document_ids IS NULL OR ... ANY(...)` pattern.
 */
export const findRelevantChunks = async (query, documentIds = null, topK = config.rag.topK) => {
  try {
    const cacheKey = `rag:${query}:${JSON.stringify(documentIds)}:${topK}`;
    const cached = chunkCache.get(cacheKey);
    if (cached) {
      logger.debug('RAG cache hit', { query: query.substring(0, 50) });
      return cached;
    }

    const { embedding } = await generateEmbedding(query);

    const { data, error } = await supabase.rpc('match_chunks', {
      query_embedding: embedding,
      match_count: topK,
      // Pass null (not empty array) so the SQL WHERE clause works correctly.
      filter_document_ids: documentIds && documentIds.length > 0 ? documentIds : null,
    });

    if (error) throw error;

    const chunks = data || [];

    if (config.logging.logSimilarityScores) {
      logger.debug('RAG similarity scores', {
        query: query.substring(0, 50),
        scores: chunks.map((c) => ({ id: c.id, similarity: c.similarity?.toFixed(4) })),
      });
    }

    // Trim to token budget to prevent context overflow
    const trimmed = trimChunksByBudget(chunks);

    chunkCache.set(cacheKey, trimmed);

    logger.info('RAG chunks retrieved', {
      queryLength: query.length,
      chunksFound: chunks.length,
      chunksAfterBudget: trimmed.length,
      documentIds: documentIds?.length ?? 'all',
    });

    return trimmed;
  } catch (error) {
    logger.error('RAG search failed', { error: error.message });
    throw new Error(`RAG search failed: ${error.message}`);
  }
};
