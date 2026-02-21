/**
 * Splits text into chunks for embedding
 * Uses overlapping chunks to maintain context
 */
export const chunkText = (text, chunkSize = 1000, overlap = 200) => {
  if (!text || text.length === 0) return [];
  
  const chunks = [];
  const words = text.split(/\s+/);
  
  let currentChunk = [];
  let currentLength = 0;
  
  for (const word of words) {
    const wordLength = word.length + 1; // +1 for space
    
    if (currentLength + wordLength > chunkSize && currentChunk.length > 0) {
      // Save current chunk
      chunks.push(currentChunk.join(' '));
      
      // Start new chunk with overlap
      const overlapWords = Math.floor(currentChunk.length * (overlap / chunkSize));
      currentChunk = currentChunk.slice(-overlapWords);
      currentLength = currentChunk.join(' ').length;
    }
    
    currentChunk.push(word);
    currentLength += wordLength;
  }
  
  // Add remaining chunk
  if (currentChunk.length > 0) {
    chunks.push(currentChunk.join(' '));
  }
  
  return chunks;
};

/**
 * Estimates token count (rough approximation: 1 token ≈ 4 characters)
 */
export const estimateTokenCount = (text) => {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
};
