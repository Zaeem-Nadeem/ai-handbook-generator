import * as Sentry from '@sentry/node';
import { config } from './env.js';

if (config.sentry.dsn) {
  Sentry.init({
    dsn: config.sentry.dsn,
    environment: config.nodeEnv,
    tracesSampleRate: config.nodeEnv === 'production' ? 0.1 : 1.0,
  });
  
  console.log('Sentry initialized');
} else {
  console.log('Sentry DSN not provided, skipping initialization');
}

export { Sentry };
