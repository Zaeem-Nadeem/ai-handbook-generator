/**
 * Utility for reading Server-Sent Events (SSE) streams
 */
export const readSSEStream = async (
  url: string,
  options: RequestInit & { getAuthToken?: () => Promise<string | null> },
  onMessage: (data: any) => void,
  onError?: (error: Error) => void,
  onComplete?: () => void
): Promise<void> => {
  try {
    // Get auth token if provided
    let authToken = '';
    if (options.getAuthToken) {
      const token = await options.getAuthToken();
      if (token) authToken = token;
    }
    
    const { getAuthToken, ...fetchOptions } = options;
    
    const response = await fetch(url, {
      ...fetchOptions,
      headers: {
        ...fetchOptions.headers,
        Accept: 'text/event-stream',
        ...(authToken && { Authorization: `Bearer ${authToken}` }),
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    if (!reader) {
      throw new Error('No reader available');
    }

    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        onComplete?.();
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            onMessage(data);
          } catch (e) {
            console.error('Failed to parse SSE data:', e);
          }
        }
      }
    }
  } catch (error) {
    onError?.(error as Error);
  }
};
