import { config } from '../config/env.js';
import { AppError } from './errorHandler.js';

/**
 * Validates file type and size before passing to controller.
 * Uses config-driven limits to keep this DRY.
 */
export const validateFile = (req, res, next) => {
  if (!req.file) {
    return next(new AppError('No file uploaded', 400));
  }

  // File size check
  if (req.file.size > config.upload.maxFileSizeBytes) {
    const maxMB = Math.round(config.upload.maxFileSizeBytes / 1024 / 1024);
    return next(new AppError(`File size exceeds ${maxMB}MB limit`, 400));
  }

  // MIME type check
  if (!config.upload.allowedMimeTypes.includes(req.file.mimetype)) {
    return next(new AppError('Only PDF files are allowed', 400));
  }

  // Additional magic-bytes check for PDFs (first 4 bytes should be %PDF)
  if (req.file.buffer) {
    const header = req.file.buffer.slice(0, 4).toString('ascii');
    if (!header.startsWith('%PDF')) {
      return next(new AppError('File is not a valid PDF (magic bytes mismatch)', 400));
    }
  }

  next();
};
