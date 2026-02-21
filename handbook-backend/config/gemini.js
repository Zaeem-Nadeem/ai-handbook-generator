import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from './env.js';

export const genAI = new GoogleGenerativeAI(config.gemini.apiKey);

export const geminiModel = genAI.getGenerativeModel({ 
  model: 'gemini-1.5-pro',
});

export const embeddingModel = genAI.getGenerativeModel({
  model: 'text-embedding-004',
});
