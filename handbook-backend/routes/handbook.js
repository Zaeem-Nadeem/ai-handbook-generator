import express from 'express';
import {
  createHandbook,
  getHandbooks,
  getHandbook,
  streamHandbookProgress,
  exportHandbook,
} from '../controllers/handbookController.js';
import { authenticate } from '../middleware/auth.js';
import { validateCreateHandbook } from '../validators/handbookValidator.js';

const router = express.Router();

router.post('/', authenticate, validateCreateHandbook, createHandbook);
router.get('/', authenticate, getHandbooks);
router.get('/:id/export', authenticate, exportHandbook);
router.get('/:id/stream', authenticate, streamHandbookProgress);
router.get('/:id', authenticate, getHandbook);

export default router;
