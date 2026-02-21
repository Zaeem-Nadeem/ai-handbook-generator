import { geminiModel } from '../config/gemini.js';
import { SYSTEM_PROMPT } from '../prompts/systemPrompt.js';
import { buildChatPrompt } from '../prompts/chatPrompt.js';
import { findRelevantChunks } from './ragService.js';
import { estimateTokens, calculateCost } from '../utils/tokenEstimator.js';
import { retryWithBackoff } from '../utils/retryHelper.js';
import { logger } from '../middleware/logger.js';

/**
 * Generate chat response using RAG
 */
export const generateChatResponse = async (userMessage, documentIds, userId) => {
  const startTime = Date.now();
  
  try {
    // Find relevant chunks
    const chunks = await findRelevantChunks(userMessage, documentIds, 5);
    
    if (chunks.length === 0) {
      return {
        response: 'I could not find relevant information in the uploaded documents to answer your question.',
        inputTokens: 0,
        outputTokens: 0,
        cost: 0,
        latencyMs: Date.now() - startTime,
        success: true,
      };
    }
    
    // Build prompt
    const prompt = buildChatPrompt(userMessage, chunks);
    const systemPrompt = SYSTEM_PROMPT;
    
    // Generate response with streaming
    const inputTokens = estimateTokens(systemPrompt + prompt);
    
    const result = await retryWithBackoff(async () => {
      const response = await geminiModel.generateContentStream({
        contents: [
          { role: 'user', parts: [{ text: systemPrompt }] },
          { role: 'user', parts: [{ text: prompt }] },
        ],
      });
      return response;
    });
    
    // Collect streamed response
    let fullResponse = '';
    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        fullResponse += text;
      }
    }
    
    const outputTokens = estimateTokens(fullResponse);
    const cost = calculateCost('gemini-1.5-pro', inputTokens, outputTokens);
    const latencyMs = Date.now() - startTime;
    
    logger.info('Chat response generated', {
      inputTokens,
      outputTokens,
      cost,
      latencyMs,
    });
    
    return {
      response: fullResponse,
      inputTokens,
      outputTokens,
      cost,
      latencyMs,
      success: true,
    };
  } catch (error) {
    logger.error('Chat generation failed', { error: error.message });
    return {
      response: `Error: ${error.message}`,
      inputTokens: 0,
      outputTokens: 0,
      cost: 0,
      latencyMs: Date.now() - startTime,
      success: false,
      errorReason: error.message,
    };
  }
};

/**
 * Stream chat response
 */
export const streamChatResponse = async function* (userMessage, documentIds) {
  try {
    const chunks = await findRelevantChunks(userMessage, documentIds, 5);
    
    if (chunks.length === 0) {
      yield { type: 'text', content: 'I could not find relevant information in the uploaded documents to answer your question.' };
      return;
    }
    
    const prompt = buildChatPrompt(userMessage, chunks);
    const systemPrompt = SYSTEM_PROMPT;
    
    const response = await geminiModel.generateContentStream({
      contents: [
        { role: 'user', parts: [{ text: systemPrompt }] },
        { role: 'user', parts: [{ text: prompt }] },
      ],
    });
    
    for await (const chunk of response.stream) {
      const text = chunk.text();
      if (text) {
        yield { type: 'text', content: text };
      }
    }
  } catch (error) {
    logger.error('Chat streaming failed', { error: error.message });
    yield { type: 'error', content: error.message };
  }
};
