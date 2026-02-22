import { cohere, generationModel } from '../config/cohere.js';
import { buildChatPrompt } from '../prompts/chatPrompt.js';
import { findRelevantChunks } from './ragService.js';
import { estimateTokens, calculateCost } from '../utils/tokenEstimator.js';
import { retryWithBackoff } from '../utils/retryHelper.js';
import { config } from '../config/env.js';
import { logger } from '../middleware/logger.js';

const CHAT_SYSTEM_PREAMBLE = 'You are a helpful assistant that answers questions based on the provided document context. Answer using ONLY information from the context. If the context does not contain enough information, say so. Be concise but thorough.';

/** Max chars for user prompt to avoid Cohere 422 / context limits */
const CHAT_PROMPT_MAX_CHARS = 12000;

const trimPrompt = (str) => (str.length > CHAT_PROMPT_MAX_CHARS ? str.slice(0, CHAT_PROMPT_MAX_CHARS) + '\n\n[Context truncated.]' : str);

/**
 * Extract response text from Cohere v2 chat response (message.content array).
 */
const getTextFromV2Response = (result) => {
  const content = result?.message?.content;
  if (!Array.isArray(content)) return '';
  return content.filter((c) => c.type === 'text').map((c) => c.text || '').join('').trim();
};

/**
 * Generate a full (non-streaming) chat response using RAG and Cohere v2 API.
 */
export const generateChatResponse = async (userMessage, documentIds, userId) => {
  const startTime = Date.now();

  try {
    const chunks = await findRelevantChunks(userMessage, documentIds, 6);

    if (chunks.length === 0) {
      return {
        response: 'I could not find relevant information in the uploaded documents to answer your question. Please rephrase or select different documents.',
        inputTokens: 0,
        outputTokens: 0,
        cost: 0,
        latencyMs: Date.now() - startTime,
        success: true,
      };
    }

    const userPrompt = trimPrompt(buildChatPrompt(userMessage, chunks));
    const inputTokens = estimateTokens(userPrompt);

    const result = await retryWithBackoff(
      () =>
        cohere.v2.chat({
          model: generationModel,
          messages: [
            { role: 'system', content: CHAT_SYSTEM_PREAMBLE },
            { role: 'user', content: userPrompt },
          ],
        }),
      config.cohere.maxRetries
    );

    const fullResponse = getTextFromV2Response(result) || '';
    const outputTokens = estimateTokens(fullResponse);
    const cost = calculateCost(generationModel, inputTokens, outputTokens);
    const latencyMs = Date.now() - startTime;

    if (config.logging.logAiLatency) {
      logger.info('Chat response generated', { inputTokens, outputTokens, cost, latencyMs });
    }

    return { response: fullResponse, inputTokens, outputTokens, cost, latencyMs, success: true };
  } catch (error) {
    logger.error('Chat generation failed', { error: error.message });
    return {
      response: `I encountered an error while processing your question. Please try again.`,
      inputTokens: 0, outputTokens: 0, cost: 0,
      latencyMs: Date.now() - startTime,
      success: false,
      errorReason: error.message,
    };
  }
};

/**
 * Async generator that streams chat response chunks via SSE.
 * Uses Cohere v2 chatStream (messages array) to avoid 422 NO_VALID_RESPONSE_GENERATED.
 */
export const streamChatResponse = async function* (userMessage, documentIds, signal) {
  try {
    const chunks = await findRelevantChunks(userMessage, documentIds, 6);

    if (chunks.length === 0) {
      yield { type: 'text', content: 'I could not find relevant information in the uploaded documents to answer your question.' };
      return;
    }

    const userPrompt = trimPrompt(buildChatPrompt(userMessage, chunks));

    const stream = await cohere.v2.chatStream({
      model: generationModel,
      messages: [
        { role: 'system', content: CHAT_SYSTEM_PREAMBLE },
        { role: 'user', content: userPrompt },
      ],
    });

    for await (const event of stream) {
      if (signal?.aborted) {
        yield { type: 'cancelled', content: '' };
        return;
      }
      const text = event.type === 'content-delta' && event.delta?.message?.content?.text != null
        ? event.delta.message.content.text
        : (event.eventType === 'text-generation' ? event.text : null);
      if (text) yield { type: 'text', content: text };
    }
  } catch (error) {
    logger.error('Chat streaming failed', { error: error.message });
    yield { type: 'error', content: error.message };
  }
};
