import { Queue } from 'bullmq';
import { redis } from '../config/redis.js';
import { logger } from '../middleware/logger.js';

/**
 * Handbook generation queue with priorities
 */
export const handbookQueue = new Queue('handbook-generation', {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: {
      age: 3600, // Keep completed jobs for 1 hour
      count: 1000, // Keep max 1000 completed jobs
    },
    removeOnFail: {
      age: 86400, // Keep failed jobs for 24 hours
    },
  },
});

/**
 * Add handbook generation job with priority
 * Smaller handbooks (fewer sections) get higher priority
 */
export const addHandbookJob = async (handbookId, documentIds, sections, userId) => {
  const priority = Math.max(1, 100 - sections.length); // More sections = lower priority
  
  const job = await handbookQueue.add(
    'generate-handbook',
    {
      handbookId,
      documentIds,
      sections,
      userId,
    },
    {
      priority,
      jobId: handbookId, // Use handbook ID as job ID to prevent duplicates
    }
  );
  
  logger.info('Handbook job added', {
    handbookId,
    jobId: job.id,
    priority,
    sectionsCount: sections.length,
  });
  
  return job;
};

/**
 * Get job status
 */
export const getJobStatus = async (jobId) => {
  const job = await handbookQueue.getJob(jobId);
  
  if (!job) {
    return null;
  }
  
  const state = await job.getState();
  const progress = job.progress || {};
  
  return {
    id: job.id,
    state,
    progress,
    data: job.data,
  };
};

/**
 * Cancel job
 */
export const cancelJob = async (jobId) => {
  const job = await handbookQueue.getJob(jobId);
  
  if (job) {
    await job.remove();
    logger.info('Job cancelled', { jobId });
    return true;
  }
  
  return false;
};
