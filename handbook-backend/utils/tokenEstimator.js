/**
 * Token estimation and cost calculation utilities
 */

// Cohere pricing (approximate; free tier: 50k–100k tokens/month)
const PRICING = {
  'command-a-03-2025': {
    input: 1.50 / 1_000_000,
    output: 2.00 / 1_000_000,
  },
  'command-r-plus-08-2024': {
    input: 1.50 / 1_000_000,
    output: 2.00 / 1_000_000,
  },
  'command-r-08-2024': {
    input: 0.50 / 1_000_000,
    output: 1.00 / 1_000_000,
  },
  'embed-multilingual-v2.0': {
    input: 0.10 / 1_000_000,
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
  const modelPricing = PRICING[model] || PRICING['command-a-03-2025'];

  const inputCost = inputTokens * modelPricing.input;
  const outputCost = outputTokens * modelPricing.output;

  return inputCost + outputCost;
};

/**
 * Get pricing info for a model
 */
export const getPricing = (model) => {
  return PRICING[model] || PRICING['command-a-03-2025'];
};
