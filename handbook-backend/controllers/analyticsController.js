import { getUserAnalytics } from '../services/analyticsService.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * Get current user analytics
 */
export const getUserStats = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { days = 30 } = req.query;

        const analytics = await getUserAnalytics(userId, parseInt(days, 10));

        // Calculate totals for the user
        const totals = analytics.reduce(
            (acc, item) => ({
                totalInputTokens: acc.totalInputTokens + (item.input_tokens || 0),
                totalOutputTokens: acc.totalOutputTokens + (item.output_tokens || 0),
                totalCost: acc.totalCost + parseFloat(item.estimated_cost_usd || 0),
                totalRequests: acc.totalRequests + 1,
            }),
            { totalInputTokens: 0, totalOutputTokens: 0, totalCost: 0, totalRequests: 0 }
        );

        res.json({
            period: `${days} days`,
            totals,
            analytics,
        });
    } catch (error) {
        next(error);
    }
};
