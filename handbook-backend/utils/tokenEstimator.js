/**
 * Token estimation and cost calculation utilities
 */

// Gemini 1.5 Pro pricing (as of 2024)
const PRICING = {
  'gemini-1.5-pro': {
    input: 1.25 / 1_000_000, // $1.25 per 1M input tokens
    output: 5.00 / 1_000_000, // $5.00 per 1M output tokens
  },
  'text-embedding-004': {
    input: 0.10 / 1_000_000, // $0.10 per 1M tokens
    output: 0,
  },
};

/**
 * Rough token estimation (1 token ≈ 4 characters for English)
 */
export const estimateTokens = (text) => {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
};

/**
 * Calculate estimated cost for an AI operation
 */
export const calculateCost = (model, inputTokens, outputTokens = 0) => {
  const modelPricing = PRICING[model] || PRICING['gemini-1.5-pro'];
  
  const inputCost = inputTokens * modelPricing.input;
  const outputCost = outputTokens * modelPricing.output;
  
  return inputCost + outputCost;
};

/**
 * Get pricing info for a model
 */
export const getPricing = (model) => {
  return PRICING[model] || PRICING['gemini-1.5-pro'];
};
