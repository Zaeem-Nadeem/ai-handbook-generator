import { config } from '../config/env.js';
import { AppError } from './errorHandler.js';

export const validateFile = (req, res, next) => {
  if (!req.file) {
    return next(new AppError('No file uploaded', 400));
  }
  
  // Check file size
  if (req.file.size > config.upload.maxFileSize) {
    return next(new AppError(`File size exceeds maximum of ${config.upload.maxFileSize} bytes`, 400));
  }
  
  // Check file type
  const allowedMimeTypes = ['application/pdf'];
  if (!allowedMimeTypes.includes(req.file.mimetype)) {
    return next(new AppError('Only PDF files are allowed', 400));
  }
  
  next();
};
