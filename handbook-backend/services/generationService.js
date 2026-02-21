import { geminiModel } from '../config/gemini.js';
import { SYSTEM_PROMPT } from '../prompts/systemPrompt.js';
import { buildHandbookSectionPrompt, HANDBOOK_SECTIONS } from '../prompts/handbookPrompts.js';
import { findRelevantChunks } from './ragService.js';
import { estimateTokens, calculateCost } from '../utils/tokenEstimator.js';
import { retryWithBackoff } from '../utils/retryHelper.js';
import { config } from '../config/env.js';
import { logger } from '../middleware/logger.js';

/**
 * Generate a single handbook section (non-streaming, for BullMQ worker).
 * Uses proper system prompt placement and section continuity context.
 */
export const generateSection = async (
  sectionTitle,
  sectionNumber,
  totalSections,
  previousSectionSummaries,
  documentIds
) => {
  const startTime = Date.now();

  try {
    const chunks = await findRelevantChunks(sectionTitle, documentIds, 10);
    const prompt = buildHandbookSectionPrompt(
      sectionTitle, sectionNumber, totalSections, previousSectionSummaries, chunks
    );

    const chat = geminiModel.startChat({
      history: [
        { role: 'user', parts: [{ text: SYSTEM_PROMPT }] },
        { role: 'model', parts: [{ text: 'Understood. I am ready to generate the handbook sections in a structured, accurate, non-repetitive manner.' }] },
      ],
    });

    const result = await retryWithBackoff(
      () => chat.sendMessage(prompt),
      config.gemini.maxRetries
    );

    const sectionContent = result.response.text();
    const inputTokens = estimateTokens(SYSTEM_PROMPT + prompt);
    const outputTokens = estimateTokens(sectionContent);
    const cost = calculateCost(config.gemini.generationModel, inputTokens, outputTokens);
    const latencyMs = Date.now() - startTime;

    logger.info('Section generated', {
      sectionTitle,
      sectionNumber,
      outputTokens,
      cost,
      latencyMs,
    });

    return { title: sectionTitle, content: sectionContent, inputTokens, outputTokens, cost, latencyMs, success: true };
  } catch (error) {
    logger.error('Section generation failed', { sectionTitle, error: error.message });
    return {
      title: sectionTitle,
      content: `## ${sectionTitle}\n\n> **Note:** Content for this section could not be generated due to an error: ${error.message}`,
      inputTokens: 0, outputTokens: 0, cost: 0,
      latencyMs: Date.now() - startTime,
      success: false,
      errorReason: error.message,
    };
  }
};

/**
 * Async generator that streams a single section for real-time handbook generation.
 */
export const streamSection = async function* (
  sectionTitle, sectionNumber, totalSections, previousSectionSummaries, documentIds, signal
) {
  try {
    const chunks = await findRelevantChunks(sectionTitle, documentIds, 10);
    const prompt = buildHandbookSectionPrompt(
      sectionTitle, sectionNumber, totalSections, previousSectionSummaries, chunks
    );

    const chat = geminiModel.startChat({
      history: [
        { role: 'user', parts: [{ text: SYSTEM_PROMPT }] },
        { role: 'model', parts: [{ text: 'Understood. I am ready to generate the handbook sections in a structured, accurate, non-repetitive manner.' }] },
      ],
    });

    const result = await chat.sendMessageStream(prompt);

    for await (const chunk of result.stream) {
      if (signal?.aborted) {
        yield { type: 'cancelled', content: '' };
        return;
      }
      const text = chunk.text();
      if (text) yield { type: 'text', content: text };
    }
  } catch (error) {
    logger.error('Section streaming failed', { sectionTitle, error: error.message });
    yield { type: 'error', content: error.message };
  }
};

export const getDefaultSections = () => HANDBOOK_SECTIONS;
