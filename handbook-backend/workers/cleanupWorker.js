import { supabase } from '../config/supabase.js';
import { chunkCache } from '../config/cache.js';
import { logger } from '../middleware/logger.js';

/**
 * Cleanup worker - runs periodically to clean up old data
 */
const cleanup = async () => {
  logger.info('Starting cleanup job');
  
  try {
    // Delete old unprocessed documents (older than 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const { error: docError } = await supabase
      .from('documents')
      .delete()
      .eq('status', 'processing')
      .lt('created_at', sevenDaysAgo.toISOString());
    
    if (docError) {
      logger.error('Failed to cleanup old documents', { error: docError.message });
    } else {
      logger.info('Cleaned up old unprocessed documents');
    }
    
    // Clear expired cache entries (handled automatically by node-cache, but we can force flush old entries)
    const stats = chunkCache.getStats();
    logger.info('Cache stats', stats);
    
    // Optionally: Delete old failed handbooks (older than 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const { error: handbookError } = await supabase
      .from('handbooks')
      .delete()
      .eq('status', 'failed')
      .lt('created_at', thirtyDaysAgo.toISOString());
    
    if (handbookError) {
      logger.error('Failed to cleanup old failed handbooks', { error: handbookError.message });
    } else {
      logger.info('Cleaned up old failed handbooks');
    }
    
    logger.info('Cleanup job completed');
  } catch (error) {
    logger.error('Cleanup job failed', { error: error.message });
  }
};

// Run cleanup every 24 hours
const CLEANUP_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours

const scheduleCleanup = () => {
  cleanup();
  setInterval(cleanup, CLEANUP_INTERVAL);
};

// Start cleanup scheduler
scheduleCleanup();
logger.info('Cleanup worker started');
