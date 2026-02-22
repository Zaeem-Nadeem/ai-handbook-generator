import { supabase } from '../config/supabase.js';
import { config } from '../config/env.js';
import { generateEmbedding } from './embeddingService.js';
import { chunkCache } from '../config/cache.js';
import { estimateTokens } from '../utils/tokenEstimator.js';
import { logger } from '../middleware/logger.js';

/**
 * Trim retrieved chunks to stay within a token budget.
 * Prevents context-window overflow for large retrievals.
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
 * Escape * for use in PostgREST ilike (PostgREST uses * as wildcard alias for %).
 */
const escapeForIlike = (s) => String(s).replace(/\*/g, '\\*');

/**
 * Fallback when vector search returns 0 chunks: find chunks that contain any significant word from the query.
 * Handles short queries ("ps command", "vim") and embedding mismatches (e.g. docs embedded with a different model).
 */
const findChunksByKeyword = async (query, documentIds, topK) => {
  const words = query
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^\w-]/g, ''))
    .filter((w) => w.length >= 2);
  if (words.length === 0) return [];

  let q = supabase
    .from('chunks')
    .select('id, content, document_id');

  if (documentIds && documentIds.length > 0) {
    q = q.in('document_id', documentIds);
  }

  // Match chunks that contain any of the query words (OR of ilike). PostgREST uses * as wildcard.
  const orConditions = words
    .map((w) => `content.ilike.*${escapeForIlike(w)}*`)
    .join(',');
  q = q.or(orConditions);
  q = q.limit(Math.min(topK * 2, 20)); // fetch a bit more, then trim by budget later

  const { data, error } = await q;
  if (error) {
    logger.warn('Keyword fallback search failed', { error: error.message });
    return [];
  }

  const chunks = (data || []).map((row) => ({
    id: row.id,
    content: row.content,
    document_id: row.document_id,
    similarity: 1, // no similarity from keyword search; use 1 so trimChunksByBudget still works
  }));

  return chunks.slice(0, topK);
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

    const { embedding } = await generateEmbedding(query, 'search_query');

    const { data, error } = await supabase.rpc('match_chunks', {
      query_embedding: embedding,
      match_count: topK,
      // Pass null (not empty array) so the SQL WHERE clause works correctly.
      filter_document_ids: documentIds && documentIds.length > 0 ? documentIds : null,
    });

    if (error) throw error;

    let chunks = data || [];

    // If vector search returns nothing (e.g. short query, or embedding mismatch), fall back to keyword search
    if (chunks.length === 0) {
      chunks = await findChunksByKeyword(query, documentIds, topK);
      if (chunks.length > 0) {
        logger.info('RAG fallback: keyword search returned chunks', { query: query.substring(0, 50), count: chunks.length });
      }
    }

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
