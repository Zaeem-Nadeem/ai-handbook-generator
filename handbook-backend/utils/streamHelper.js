/**
 * Helper functions for Server-Sent Events (SSE) streaming
 */

export const setupSSE = (res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
};

export const sendSSE = (res, event, data) => {
  const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  res.write(message);
};

export const sendSSEProgress = (res, progress, section, content = null) => {
  sendSSE(res, 'progress', {
    progress,
    section,
    content,
    timestamp: new Date().toISOString(),
  });
};

export const sendSSEComplete = (res, data) => {
  sendSSE(res, 'complete', data);
  res.end();
};

export const sendSSEError = (res, error) => {
  sendSSE(res, 'error', {
    error: error.message || 'An error occurred',
    timestamp: new Date().toISOString(),
  });
  res.end();
};
