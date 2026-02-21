import express from 'express';
import {
  sendMessage,
  streamMessage,
} from '../controllers/chatController.js';
import { authenticate } from '../middleware/auth.js';
import { chatLimiter } from '../middleware/rateLimiter.js';
import { validateChatMessage } from '../validators/chatValidator.js';

const router = express.Router();

router.post('/message', authenticate, chatLimiter, validateChatMessage, sendMessage);
router.post('/stream', authenticate, chatLimiter, validateChatMessage, streamMessage);

export default router;
