import express from 'express';
import multer from 'multer';
import { uploadDocument } from '../controllers/uploadController.js';
import { authenticate } from '../middleware/auth.js';
import { uploadLimiter } from '../middleware/rateLimiter.js';
import { validateFile } from '../middleware/fileValidator.js';
import { validateUpload } from '../validators/uploadValidator.js';

const router = express.Router();

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

router.post(
  '/',
  authenticate,
  uploadLimiter,
  upload.single('file'),
  validateFile,
  validateUpload,
  uploadDocument
);

export default router;
