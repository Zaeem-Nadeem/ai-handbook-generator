/**
 * Cleans and normalizes text extracted from PDFs
 */
export const cleanText = (text) => {
  if (!text) return '';
  
  // Remove excessive whitespace
  let cleaned = text.replace(/\s+/g, ' ');
  
  // Remove special characters that might interfere with embeddings
  cleaned = cleaned.replace(/[\x00-\x1F\x7F]/g, '');
  
  // Normalize line breaks
  cleaned = cleaned.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  
  // Remove multiple consecutive newlines
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
  
  // Trim
  cleaned = cleaned.trim();
  
  return cleaned;
};

/**
 * Estimates word count
 */
export const estimateWordCount = (text) => {
  if (!text) return 0;
  return text.split(/\s+/).filter(word => word.length > 0).length;
};
