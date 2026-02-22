import { cohere, generationModel } from '../config/cohere.js';
import { supabase } from '../config/supabase.js';
import { SYSTEM_PROMPT } from '../prompts/systemPrompt.js';
import {
  buildOutlinePrompt,
  buildHandbookSectionPrompt,
  buildChapterSummaryPrompt,
  getDefaultSections,
} from '../prompts/handbookPrompts.js';
import { findRelevantChunks } from './ragService.js';
import { estimateTokens, calculateCost } from '../utils/tokenEstimator.js';
import { retryWithBackoff } from '../utils/retryHelper.js';
import { config } from '../config/env.js';
import { logger } from '../middleware/logger.js';

const OUTLINE_CONTEXT_MAX_CHARS = 14000; // ~3.5k tokens for outline prompt
const SUMMARY_INPUT_MAX_CHARS = 8000;   // truncate chapter for summary if needed

/**
 * Fetch chunk contents for the given documents to build document context (e.g. for outline).
 */
const getChunkContentsForDocuments = async (documentIds, maxChars = OUTLINE_CONTEXT_MAX_CHARS) => {
  const { data, error } = await supabase
    .from('chunks')
    .select('content, chunk_index')
    .in('document_id', documentIds)
    .order('document_id')
    .order('chunk_index');
  if (error) throw error;
  const chunks = data || [];
  let text = chunks.map((c) => c.content).join('\n\n---\n\n');
  if (text.length > maxChars) text = text.slice(0, maxChars) + '\n\n[... truncated for outline ...]';
  return text;
};

/**
 * Parse numbered list from model output (e.g. "1. Introduction\n2. Getting Started").
 */
const parseOutlineList = (text) => {
  const titles = [];
  const lines = text.split(/\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const m = line.match(/^\d+[.)]\s*(.+)$/);
    if (m) titles.push(m[1].trim());
  }
  return titles;
};

/** Extract text from Cohere v2 chat response (message.content array). */
const getTextFromV2Response = (result) => {
  const content = result?.message?.content;
  if (!Array.isArray(content)) return '';
  return content.filter((c) => c.type === 'text').map((c) => c.text || '').join('').trim();
};

/**
 * Generate a dynamic handbook outline from document content (8–14 chapters).
 * Uses Cohere v2 API. Falls back to getDefaultSections() if outline generation fails.
 */
export const generateOutline = async (documentIds) => {
  try {
    const fullDocumentContext = await getChunkContentsForDocuments(documentIds);
    if (!fullDocumentContext || fullDocumentContext.length < 100) {
      logger.warn('Outline: insufficient document context, using default sections');
      return getDefaultSections();
    }
    const prompt = buildOutlinePrompt(fullDocumentContext);
    const result = await retryWithBackoff(
      () =>
        cohere.v2.chat({
          model: generationModel,
          messages: [{ role: 'user', content: prompt }],
        }),
      config.cohere.maxRetries
    );
    const raw = getTextFromV2Response(result) || (result?.text ?? '').trim();
    const sections = parseOutlineList(raw);
    if (sections.length >= 8 && sections.length <= 24) {
      logger.info('Outline generated from document', { sectionsCount: sections.length });
      return sections;
    }
    logger.warn('Outline parse returned unexpected count, using default', { count: sections.length });
    return getDefaultSections();
  } catch (err) {
    logger.error('Outline generation failed, using default sections', { error: err.message });
    return getDefaultSections();
  }
};

/**
 * Generate a short summary of a chapter for continuity (150–250 words).
 * Used so we pass only summaries to the next chapter, not full content.
 */
export const generateChapterSummary = async (chapterContent) => {
  const input = chapterContent.length > SUMMARY_INPUT_MAX_CHARS
    ? chapterContent.slice(0, SUMMARY_INPUT_MAX_CHARS) + '\n\n[...]'
    : chapterContent;
  const prompt = buildChapterSummaryPrompt(input);
  const result = await retryWithBackoff(
    () => cohere.chat({ model: generationModel, message: prompt }),
    config.cohere.maxRetries
  );
  return (result?.text ?? '').trim();
};

/**
 * Generate a single handbook section (non-streaming, for BullMQ worker).
 * previousSectionSummaries: array of chapter summaries (not full content) for continuity.
 * Uses Cohere Command model with system preamble and section continuity context.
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
    const chunks = await findRelevantChunks(sectionTitle, documentIds, 5);
    const prompt = buildHandbookSectionPrompt(
      sectionTitle, sectionNumber, totalSections, previousSectionSummaries, chunks
    );

    const result = await retryWithBackoff(
      () =>
        cohere.chat({
          model: generationModel,
          preamble: SYSTEM_PROMPT,
          message: prompt,
          maxTokens: 4096,
        }),
      config.cohere.maxRetries
    );

    const sectionContent = result?.text ?? '';
    const inputTokens = estimateTokens(SYSTEM_PROMPT + prompt);
    const outputTokens = estimateTokens(sectionContent);
    const cost = calculateCost(generationModel, inputTokens, outputTokens);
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
    const chunks = await findRelevantChunks(sectionTitle, documentIds, 5);
    const prompt = buildHandbookSectionPrompt(
      sectionTitle, sectionNumber, totalSections, previousSectionSummaries, chunks
    );

    const stream = await cohere.v2.chatStream({
      model: generationModel,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      maxTokens: 2500,
      frequencyPenalty: 0.35,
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
    logger.error('Section streaming failed', { sectionTitle, error: error.message });
    yield { type: 'error', content: error.message };
  }
};

export { getDefaultSections };
