import { supabase } from '../config/supabase.js';
import { extractTextFromPDF } from '../services/pdfService.js';
import { chunkText, estimateTokenCount } from '../utils/chunker.js';
import { generateEmbedding } from '../services/embeddingService.js';
import { recordAnalytics } from '../services/analyticsService.js';
import { logger } from '../middleware/logger.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * Upload and process PDF document
 */
export const uploadDocument = async (req, res, next) => {
  const startTime = Date.now();
  const userId = req.user.id;
  
  try {
    if (!req.file) {
      throw new AppError('No file uploaded', 400);
    }
    
    // Extract text from PDF
    const { text, pageCount, wordCount } = await extractTextFromPDF(req.file.buffer);
    
    // Create document record
    const { data: document, error: docError } = await supabase
      .from('documents')
      .insert({
        user_id: userId,
        name: req.file.originalname,
        size: req.file.size,
        page_count: pageCount,
        status: 'processing',
      })
      .select()
      .single();
    
    if (docError) {
      throw new AppError(`Failed to create document: ${docError.message}`, 500);
    }
    
    // Chunk text
    const chunks = chunkText(text, 1000, 200);
    
    // Generate embeddings and store chunks
    let totalEmbeddingCost = 0;
    let totalEmbeddingTokens = 0;
    
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const tokenCount = estimateTokenCount(chunk);
      
      try {
        const { embedding, inputTokens, cost } = await generateEmbedding(chunk);
        totalEmbeddingCost += cost;
        totalEmbeddingTokens += inputTokens;
        
        // Store chunk with embedding (Supabase pgvector accepts array directly)
        const { error: chunkError } = await supabase
          .from('chunks')
          .insert({
            document_id: document.id,
            content: chunk,
            chunk_index: i,
            token_count: tokenCount,
            embedding: embedding, // Array format for pgvector
          });
        
        if (chunkError) {
          logger.error('Failed to store chunk', { error: chunkError.message, chunkIndex: i });
        }
      } catch (error) {
        logger.error('Failed to generate embedding for chunk', { error: error.message, chunkIndex: i });
      }
    }
    
    // Update document status
    await supabase
      .from('documents')
      .update({ status: 'completed' })
      .eq('id', document.id);
    
    // Record analytics
    await recordAnalytics({
      userId,
      operationType: 'embedding',
      inputTokens: totalEmbeddingTokens,
      outputTokens: 0,
      cost: totalEmbeddingCost,
      latencyMs: Date.now() - startTime,
      success: true,
    });
    
    logger.info('Document processed', {
      documentId: document.id,
      chunksCount: chunks.length,
      totalCost: totalEmbeddingCost,
    });
    
    res.json({
      document: {
        id: document.id,
        name: document.name,
        size: document.size,
        pageCount: document.page_count,
        status: 'completed',
        chunksCount: chunks.length,
        wordCount,
      },
    });
  } catch (error) {
    next(error);
  }
};
