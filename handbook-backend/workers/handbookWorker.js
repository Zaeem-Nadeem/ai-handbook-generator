import { Worker } from 'bullmq';
import { redis } from '../config/redis.js';
import { supabase } from '../config/supabase.js';
import { generateOutline, generateSection, generateChapterSummary, getDefaultSections } from '../services/generationService.js';
import { recordAnalytics } from '../services/analyticsService.js';
import { logger } from '../middleware/logger.js';

const worker = new Worker(
  'handbook-generation',
  async (job) => {
    let { handbookId, documentIds, sections, userId } = job.data;

    // Dynamic outline: if no sections provided, generate from document content
    if (!sections || sections.length === 0) {
      logger.info('No sections provided, generating outline from documents', { handbookId });
      sections = await generateOutline(documentIds);
    }
    if (!sections || sections.length === 0) {
      logger.warn('Outline returned no sections, using default outline');
      sections = getDefaultSections();
    }

    logger.info('Processing handbook job', {
      jobId: job.id,
      handbookId,
      sectionsCount: sections.length,
    });

    // Update status to generating
    await supabase
      .from('handbooks')
      .update({
        status: 'generating',
        progress_percent: 0,
      })
      .eq('id', handbookId);

    let fullContent = '';
    const previousChapterSummaries = [];
    let totalCost = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;

    // Generate each section (pass summaries only for continuity; generate summary after each chapter)
    for (let i = 0; i < sections.length; i++) {
      const sectionTitle = sections[i];
      const sectionNumber = i + 1;
      const totalSections = sections.length;

      // Check if job was cancelled
      const jobState = await job.getState();
      if (jobState === 'failed' || jobState === 'removed') {
        logger.info('Job cancelled or failed', { jobId: job.id, state: jobState });
        throw new Error('Job cancelled');
      }

      // Renew lock before long operation (section generation can take 20-30s)
      await job.updateProgress({ section: sectionNumber, total: totalSections });

      // Generate section (continuity via summaries only, not full previous content)
      const result = await generateSection(
        sectionTitle,
        sectionNumber,
        totalSections,
        previousChapterSummaries,
        documentIds
      );

      // Append to content
      fullContent += `\n\n${result.content}\n\n`;

      // Generate chapter summary for continuity (keeps context window bounded)
      try {
        const summary = await generateChapterSummary(result.content);
        if (summary) previousChapterSummaries.push(summary);
      } catch (err) {
        logger.warn('Chapter summary failed, continuing without it', { sectionNumber, error: err.message });
      }

      // Update progress
      const progress = Math.round(((i + 1) / totalSections) * 100);
      await supabase
        .from('handbooks')
        .update({
          current_section: sectionNumber,
          progress_percent: progress,
          content: fullContent,
        })
        .eq('id', handbookId);

      // Update job progress
      await job.updateProgress({
        section: sectionNumber,
        total: totalSections,
        progress,
      });

      // Accumulate costs
      totalCost += result.cost;
      totalInputTokens += result.inputTokens;
      totalOutputTokens += result.outputTokens;
    }

    // Calculate word count
    const wordCount = fullContent.split(/\s+/).filter(w => w.length > 0).length;

    // Update handbook as completed
    await supabase
      .from('handbooks')
      .update({
        status: 'completed',
        content: fullContent,
        word_count: wordCount,
        progress_percent: 100,
        completed_at: new Date().toISOString(),
      })
      .eq('id', handbookId);

    // Record analytics
    await recordAnalytics({
      userId,
      operationType: 'handbook',
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens,
      cost: totalCost,
      latencyMs: Date.now() - job.timestamp,
      success: true,
    });

    logger.info('Handbook generation completed', {
      handbookId,
      wordCount,
      totalCost,
    });

    return {
      handbookId,
      wordCount,
      sectionsGenerated: sections.length,
      totalCost,
    };
  },
  {
    connection: redis,
    concurrency: 1, // Process 1 handbook at a time to avoid rate limits
    lockDuration: 600000, // 10 minutes lock duration (sections can take 20-30s each)
    maxStalledCount: 3, // Allow 3 stalled attempts before failing
  }
);

worker.on('completed', (job) => {
  logger.info('Handbook job completed', { jobId: job.id });
});

worker.on('failed', (job, err) => {
  logger.error('Handbook job failed', {
    jobId: job?.id,
    error: err.message,
  });

  // Update handbook status to failed
  if (job?.data?.handbookId) {
    supabase
      .from('handbooks')
      .update({
        status: 'failed',
        error_message: err.message,
      })
      .eq('id', job.data.handbookId)
      .catch((error) => {
        logger.error('Failed to update handbook status', { error: error.message });
      });
  }
});

worker.on('error', (err) => {
  logger.error('Worker error', { error: err.message });
});

console.log('Handbook worker started');
