import express from 'express';
import { getUserStats } from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.get('/me', authenticate, getUserStats);

export default router;
