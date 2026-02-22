import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',

  supabase: {
    url: process.env.SUPABASE_URL,
    serviceKey: process.env.SUPABASE_SERVICE_KEY,
    anonKey: process.env.SUPABASE_ANON_KEY,
  },

  cohere: {
    apiKey: process.env.COHERE_API_KEY,
    // Current models (command/command-light removed Sep 2025): command-a-03-2025, command-r-plus-08-2024, command-r-08-2024
    generationModel: process.env.COHERE_GENERATION_MODEL || 'command-r-08-2024',
    // embed-multilingual-v2.0: 768 dims (matches pgvector schema)
    embeddingModel: process.env.COHERE_EMBEDDING_MODEL || 'embed-multilingual-v2.0',
    timeoutMs: parseInt(process.env.AI_TIMEOUT_MS || '30000', 10),
    maxRetries: parseInt(process.env.AI_MAX_RETRIES || '3', 10),
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
  },

  sentry: {
    dsn: process.env.SENTRY_DSN || null,
  },

  upload: {
    maxFileSizeBytes: parseInt(process.env.MAX_FILE_SIZE_BYTES || String(50 * 1024 * 1024), 10),
    allowedMimeTypes: ['application/pdf'],
  },

  rag: {
    topK: parseInt(process.env.TOP_K_CHUNKS || '8', 10),
    chunkSize: parseInt(process.env.MAX_CHUNK_TOKENS || '1000', 10),
    chunkOverlap: parseInt(process.env.CHUNK_OVERLAP_TOKENS || '200', 10),
    embeddingBatchSize: parseInt(process.env.EMBEDDING_BATCH_SIZE || '20', 10),
    embeddingConcurrency: parseInt(process.env.EMBEDDING_CONCURRENCY || '5', 10),
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
    logAiLatency: process.env.LOG_AI_LATENCY === 'true',
    logSimilarityScores: process.env.LOG_SIMILARITY_SCORES === 'true',
  },
};

// Hard-fail on missing critical vars in production
const requiredVars = ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'SUPABASE_ANON_KEY', 'COHERE_API_KEY'];
const missing = requiredVars.filter((v) => !process.env[v]);
if (missing.length > 0) {
  const msg = `[config] Missing required environment variables: ${missing.join(', ')}`;
  if (config.nodeEnv === 'production') {
    throw new Error(msg);
  } else {
    console.warn(`⚠️  ${msg}`);
  }
}
