import { geminiModel } from '../config/gemini.js';
import { SYSTEM_PROMPT } from '../prompts/systemPrompt.js';
import { buildHandbookSectionPrompt, HANDBOOK_SECTIONS } from '../prompts/handbookPrompts.js';
import { findRelevantChunks } from './ragService.js';
import { estimateTokens, calculateCost } from '../utils/tokenEstimator.js';
import { retryWithBackoff } from '../utils/retryHelper.js';
import { logger } from '../middleware/logger.js';

/**
 * Generate a single handbook section
 */
export const generateSection = async (
  sectionTitle,
  sectionNumber,
  totalSections,
  previousSections,
  documentIds
) => {
  const startTime = Date.now();
  
  try {
    // Find relevant chunks for this section
    const chunks = await findRelevantChunks(sectionTitle, documentIds, 10);
    
    // Build prompt
    const prompt = buildHandbookSectionPrompt(
      sectionTitle,
      sectionNumber,
      totalSections,
      previousSections,
      chunks
    );
    
    // Generate section
    const result = await retryWithBackoff(async () => {
      const response = await geminiModel.generateContentStream({
        contents: [
          { role: 'user', parts: [{ text: SYSTEM_PROMPT }] },
          { role: 'user', parts: [{ text: prompt }] },
        ],
      });
      return response;
    });
    
    // Collect streamed response
    let sectionContent = '';
    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        sectionContent += text;
      }
    }
    
    const inputTokens = estimateTokens(SYSTEM_PROMPT + prompt);
    const outputTokens = estimateTokens(sectionContent);
    const cost = calculateCost('gemini-1.5-pro', inputTokens, outputTokens);
    const latencyMs = Date.now() - startTime;
    
    logger.info('Section generated', {
      sectionTitle,
      sectionNumber,
      inputTokens,
      outputTokens,
      cost,
      latencyMs,
    });
    
    return {
      title: sectionTitle,
      content: sectionContent,
      inputTokens,
      outputTokens,
      cost,
      latencyMs,
      success: true,
    };
  } catch (error) {
    logger.error('Section generation failed', {
      sectionTitle,
      error: error.message,
    });
    
    return {
      title: sectionTitle,
      content: `## ${sectionTitle}\n\nError generating this section: ${error.message}`,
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
 * Stream section generation
 */
export const streamSection = async function* (
  sectionTitle,
  sectionNumber,
  totalSections,
  previousSections,
  documentIds
) {
  try {
    const chunks = await findRelevantChunks(sectionTitle, documentIds, 10);
    
    const prompt = buildHandbookSectionPrompt(
      sectionTitle,
      sectionNumber,
      totalSections,
      previousSections,
      chunks
    );
    
    const response = await geminiModel.generateContentStream({
      contents: [
        { role: 'user', parts: [{ text: SYSTEM_PROMPT }] },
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
    logger.error('Section streaming failed', { error: error.message });
    yield { type: 'error', content: error.message };
  }
};

/**
 * Get default handbook sections
 */
export const getDefaultSections = () => {
  return HANDBOOK_SECTIONS;
};
