import { supabase } from '../config/supabase.js';
import { generateEmbedding } from './embeddingService.js';
import { chunkCache } from '../config/cache.js';
import { logger } from '../middleware/logger.js';

/**
 * Find relevant chunks using vector similarity search
 */
export const findRelevantChunks = async (query, documentIds = null, topK = 5) => {
  try {
    // Check cache first
    const cacheKey = `rag:${query}:${JSON.stringify(documentIds)}:${topK}`;
    const cached = chunkCache.get(cacheKey);
    if (cached) {
      logger.info('RAG cache hit', { query: query.substring(0, 50) });
      return cached;
    }
    
    // Generate query embedding
    const { embedding } = await generateEmbedding(query);
    
    // Call match_chunks function
    const { data, error } = await supabase.rpc('match_chunks', {
      query_embedding: embedding,
      match_count: topK,
      filter_document_ids: documentIds || null,
    });
    
    if (error) {
      throw error;
    }
    
    const chunks = data || [];
    
    // Cache the result
    chunkCache.set(cacheKey, chunks);
    
    logger.info('RAG chunks found', {
      queryLength: query.length,
      chunksFound: chunks.length,
      documentIds: documentIds?.length || 'all',
    });
    
    return chunks;
  } catch (error) {
    logger.error('RAG search failed', { error: error.message });
    throw new Error(`RAG search failed: ${error.message}`);
  }
};
