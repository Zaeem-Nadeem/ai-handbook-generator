import { supabase } from '../config/supabase.js';
import { logger } from '../middleware/logger.js';

/**
 * Record analytics event
 */
export const recordAnalytics = async (data) => {
  try {
    const { error } = await supabase
      .from('analytics')
      .insert({
        user_id: data.userId,
        operation_type: data.operationType,
        input_tokens: data.inputTokens || 0,
        output_tokens: data.outputTokens || 0,
        estimated_cost_usd: data.cost || 0,
        latency_ms: data.latencyMs || 0,
        success: data.success !== false,
        error_reason: data.errorReason || null,
      });
    
    if (error) {
      logger.error('Analytics recording failed', { error: error.message });
    }
  } catch (error) {
    logger.error('Analytics recording error', { error: error.message });
  }
};

/**
 * Get user analytics summary
 */
export const getUserAnalytics = async (userId, days = 30) => {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    const { data, error } = await supabase
      .from('analytics')
      .select('*')
      .eq('user_id', userId)
      .gte('created_at', startDate.toISOString())
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    return data || [];
  } catch (error) {
    logger.error('Get user analytics failed', { error: error.message });
    return [];
  }
};

/**
 * Get global analytics (admin)
 */
export const getGlobalAnalytics = async (days = 30) => {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    const { data, error } = await supabase
      .from('analytics')
      .select('*')
      .gte('created_at', startDate.toISOString())
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    return data || [];
  } catch (error) {
    logger.error('Get global analytics failed', { error: error.message });
    return [];
  }
};
