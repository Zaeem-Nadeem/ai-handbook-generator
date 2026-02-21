import express from 'express';
import { getGlobalStats } from '../controllers/adminController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// TODO: Add admin role check middleware
router.get('/stats', authenticate, getGlobalStats);

export default router;
