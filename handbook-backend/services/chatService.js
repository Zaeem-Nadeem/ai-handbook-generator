import { geminiModel } from '../config/gemini.js';
import { SYSTEM_PROMPT } from '../prompts/systemPrompt.js';
import { buildChatPrompt } from '../prompts/chatPrompt.js';
import { findRelevantChunks } from './ragService.js';
import { estimateTokens, calculateCost } from '../utils/tokenEstimator.js';
import { retryWithBackoff } from '../utils/retryHelper.js';
import { config } from '../config/env.js';
import { logger } from '../middleware/logger.js';

/**
 * Generate a full (non-streaming) chat response using RAG.
 * Correct system prompt placement: system role in the chat history.
 */
export const generateChatResponse = async (userMessage, documentIds, userId) => {
  const startTime = Date.now();

  try {
    const chunks = await findRelevantChunks(userMessage, documentIds);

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

    const userPrompt = buildChatPrompt(userMessage, chunks);
    const inputTokens = estimateTokens(SYSTEM_PROMPT + userPrompt);

    // Gemini chat with proper system instruction + user prompt separation
    const chat = geminiModel.startChat({
      history: [
        { role: 'user', parts: [{ text: SYSTEM_PROMPT }] },
        { role: 'model', parts: [{ text: 'Understood. I will answer questions strictly using the provided document context.' }] },
      ],
    });

    const result = await retryWithBackoff(
      () => chat.sendMessage(userPrompt),
      config.gemini.maxRetries
    );

    const fullResponse = result.response.text();
    const outputTokens = estimateTokens(fullResponse);
    const cost = calculateCost(config.gemini.generationModel, inputTokens, outputTokens);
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
 * Handles client-abort signal to stop the generation mid-stream.
 */
export const streamChatResponse = async function* (userMessage, documentIds, signal) {
  try {
    const chunks = await findRelevantChunks(userMessage, documentIds);

    if (chunks.length === 0) {
      yield { type: 'text', content: 'I could not find relevant information in the uploaded documents to answer your question.' };
      return;
    }

    const userPrompt = buildChatPrompt(userMessage, chunks);

    const chat = geminiModel.startChat({
      history: [
        { role: 'user', parts: [{ text: SYSTEM_PROMPT }] },
        { role: 'model', parts: [{ text: 'Understood. I will answer questions strictly using the provided document context.' }] },
      ],
    });

    const result = await chat.sendMessageStream(userPrompt);

    for await (const chunk of result.stream) {
      if (signal?.aborted) {
        yield { type: 'cancelled', content: '' };
        return;
      }
      const text = chunk.text();
      if (text) yield { type: 'text', content: text };
    }
  } catch (error) {
    logger.error('Chat streaming failed', { error: error.message });
    yield { type: 'error', content: error.message };
  }
};
