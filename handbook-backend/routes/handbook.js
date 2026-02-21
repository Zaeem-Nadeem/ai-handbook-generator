import express from 'express';
import {
  createHandbook,
  getHandbooks,
  getHandbook,
  streamHandbookProgress,
} from '../controllers/handbookController.js';
import { authenticate } from '../middleware/auth.js';
import { validateCreateHandbook } from '../validators/handbookValidator.js';

const router = express.Router();

router.post('/', authenticate, validateCreateHandbook, createHandbook);
router.get('/', authenticate, getHandbooks);
router.get('/:id', authenticate, getHandbook);
router.get('/:id/stream', authenticate, streamHandbookProgress);

export default router;
