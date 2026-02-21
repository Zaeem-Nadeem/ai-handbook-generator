import pdfParse from 'pdf-parse';
import { cleanText, estimateWordCount } from '../utils/textCleaner.js';
import { logger } from '../middleware/logger.js';

/**
 * Extract and clean text from PDF buffer
 */
export const extractTextFromPDF = async (pdfBuffer) => {
  try {
    const data = await pdfParse(pdfBuffer);
    const rawText = data.text;
    const cleanedText = cleanText(rawText);
    const wordCount = estimateWordCount(cleanedText);
    const pageCount = data.numpages;
    
    logger.info('PDF extracted', {
      pageCount,
      wordCount,
      textLength: cleanedText.length,
    });
    
    return {
      text: cleanedText,
      pageCount,
      wordCount,
      metadata: {
        info: data.info,
        metadata: data.metadata,
      },
    };
  } catch (error) {
    logger.error('PDF extraction failed', { error: error.message });
    throw new Error(`Failed to extract text from PDF: ${error.message}`);
  }
};
