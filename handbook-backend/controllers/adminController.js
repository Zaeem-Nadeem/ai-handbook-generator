import { getGlobalAnalytics } from '../services/analyticsService.js';
import { supabase } from '../config/supabase.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * Get global analytics (admin only)
 */
export const getGlobalStats = async (req, res, next) => {
  try {
    const { days = 30 } = req.query;
    
    const analytics = await getGlobalAnalytics(parseInt(days, 10));
    
    // Calculate totals
    const totals = analytics.reduce(
      (acc, item) => ({
        totalInputTokens: acc.totalInputTokens + (item.input_tokens || 0),
        totalOutputTokens: acc.totalOutputTokens + (item.output_tokens || 0),
        totalCost: acc.totalCost + parseFloat(item.estimated_cost_usd || 0),
        totalRequests: acc.totalRequests + 1,
      }),
      { totalInputTokens: 0, totalOutputTokens: 0, totalCost: 0, totalRequests: 0 }
    );
    
    // Get user counts
    const { data: users, error: userError } = await supabase
      .from('analytics')
      .select('user_id')
      .gte('created_at', new Date(Date.now() - parseInt(days, 10) * 24 * 60 * 60 * 1000).toISOString());
    
    const uniqueUsers = new Set((users || []).map(u => u.user_id)).size;
    
    res.json({
      period: `${days} days`,
      totals,
      uniqueUsers,
      analytics: analytics.slice(0, 100), // Limit to recent 100
    });
  } catch (error) {
    next(error);
  }
};
