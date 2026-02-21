import * as Sentry from '@sentry/node';
import { logger } from './logger.js';

export const errorHandler = (err, req, res, next) => {
  const requestId = req.id || 'unknown';
  
  logger.error('Error occurred', {
    requestId,
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });
  
  // Send to Sentry
  if (Sentry) {
    Sentry.captureException(err, {
      tags: { requestId },
      extra: {
        path: req.path,
        method: req.method,
        body: req.body,
      },
    });
  }
  
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Internal Server Error';
  
  res.status(statusCode).json({
    error: message,
    requestId,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

export class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.status = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}
