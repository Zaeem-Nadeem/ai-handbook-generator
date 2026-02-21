import { supabase } from '../config/supabase.js';
import { extractTextFromPDF } from '../services/pdfService.js';
import { chunkText, estimateTokenCount } from '../utils/chunker.js';
import { generateEmbeddingsBatch } from '../services/embeddingService.js';
import { recordAnalytics } from '../services/analyticsService.js';
import { config } from '../config/env.js';
import { logger } from '../middleware/logger.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * Upload and process a PDF document.
 * Flow: extract → chunk → batch-embed (p-limit) → store → complete
 */
export const uploadDocument = async (req, res, next) => {
  const startTime = Date.now();
  const userId = req.user.id;

  try {
    if (!req.file) throw new AppError('No file uploaded', 400);

    // Step 1: Extract & clean text
    const { text, pageCount, wordCount } = await extractTextFromPDF(req.file.buffer);

    // Step 2: Create document record (status = processing)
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

    if (docError) throw new AppError(`Failed to create document: ${docError.message}`, 500);

    // Step 3: Chunk text
    const chunks = chunkText(text, config.rag.chunkSize, config.rag.chunkOverlap);
    logger.info('PDF chunked', { documentId: document.id, chunksCount: chunks.length });

    // Step 4: Batch embed with p-limit concurrency
    const embeddingResults = await generateEmbeddingsBatch(chunks);

    // Step 5: Store chunks with embeddings
    let totalEmbeddingCost = 0;
    let totalEmbeddingTokens = 0;
    let storedCount = 0;

    for (let i = 0; i < chunks.length; i++) {
      const result = embeddingResults[i];
      if (!result) continue; // skip failed embedding items

      totalEmbeddingCost += result.cost;
      totalEmbeddingTokens += result.inputTokens;

      const { error: chunkError } = await supabase.from('chunks').insert({
        document_id: document.id,
        content: chunks[i],
        chunk_index: i,
        token_count: estimateTokenCount(chunks[i]),
        // Pass as plain JS array — Supabase pgvector accepts JSON arrays
        embedding: result.embedding,
      });

      if (chunkError) {
        logger.error('Failed to store chunk', { chunkIndex: i, error: chunkError.message });
      } else {
        storedCount++;
      }
    }

    // Step 6: Mark document ready
    const finalStatus = storedCount > 0 ? 'completed' : 'failed';
    await supabase.from('documents').update({ status: finalStatus }).eq('id', document.id);

    // Step 7: Record analytics
    await recordAnalytics({
      userId,
      operationType: 'embedding',
      inputTokens: totalEmbeddingTokens,
      outputTokens: 0,
      cost: totalEmbeddingCost,
      latencyMs: Date.now() - startTime,
      success: finalStatus === 'completed',
    });

    logger.info('Document processed', {
      documentId: document.id,
      chunksStored: storedCount,
      totalChunks: chunks.length,
      totalCost: totalEmbeddingCost,
      latencyMs: Date.now() - startTime,
    });

    res.status(201).json({
      document: {
        id: document.id,
        name: document.name,
        size: document.size,
        pageCount: document.page_count,
        status: finalStatus,
        chunksCount: storedCount,
        wordCount,
      },
    });
  } catch (error) {
    next(error);
  }
};
