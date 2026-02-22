import { supabase } from '../config/supabase.js';
import { addHandbookJob } from '../services/jobService.js';
import { generateDOCX } from '../utils/docxExporter.js';
import { setupSSE, sendSSE, sendSSEError } from '../utils/streamHelper.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * Create handbook generation job
 */
export const createHandbook = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { documentIds, title, sections } = req.body;

    // Verify documents belong to user
    const { data: documents, error: docError } = await supabase
      .from('documents')
      .select('id')
      .eq('user_id', userId)
      .in('id', documentIds);

    if (docError) {
      throw new AppError(`Failed to verify documents: ${docError.message}`, 500);
    }

    if (documents.length !== documentIds.length) {
      throw new AppError('Some documents not found or access denied', 403);
    }

    // Use provided sections if any; otherwise worker will generate dynamic outline from document content
    const handbookSections = Array.isArray(sections) && sections.length > 0 ? sections : [];

    // Create handbook record
    const { data: handbook, error: handbookError } = await supabase
      .from('handbooks')
      .insert({
        user_id: userId,
        document_ids: documentIds,
        title: title || 'Generated Handbook',
        status: 'pending',
        current_section: 0,
        progress_percent: 0,
      })
      .select()
      .single();

    if (handbookError) {
      throw new AppError(`Failed to create handbook: ${handbookError.message}`, 500);
    }

    // Add to job queue
    await addHandbookJob(handbook.id, documentIds, handbookSections, userId);

    res.json({
      handbook: {
        id: handbook.id,
        title: handbook.title,
        status: handbook.status,
        documentIds: handbook.document_ids,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get user's handbooks
 */
export const getHandbooks = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const { data, error } = await supabase
      .from('handbooks')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      throw new AppError(`Failed to fetch handbooks: ${error.message}`, 500);
    }

    res.json({ handbooks: data || [] });
  } catch (error) {
    next(error);
  }
};

/**
 * Get single handbook
 */
export const getHandbook = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const { data, error } = await supabase
      .from('handbooks')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error || !data) {
      throw new AppError('Handbook not found', 404);
    }

    res.json({ handbook: data });
  } catch (error) {
    next(error);
  }
};

/**
 * Export handbook as DOCX (or other format via query.format).
 * GET /api/handbooks/:id/export?format=docx
 */
export const exportHandbook = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const format = (req.query.format || 'docx').toLowerCase();

    const { data: handbook, error } = await supabase
      .from('handbooks')
      .select('id, title, content, status')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error || !handbook) {
      throw new AppError('Handbook not found', 404);
    }
    if (handbook.status !== 'completed') {
      throw new AppError('Handbook is not ready for export. Complete generation first.', 400);
    }
    if (!handbook.content || !handbook.content.trim()) {
      throw new AppError('Handbook has no content to export', 400);
    }

    if (format === 'docx') {
      const buffer = await generateDOCX(handbook.content, handbook.title || 'Handbook');
      const filename = `${(handbook.title || 'handbook').replace(/[^a-zA-Z0-9-_]/g, '_')}.docx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
      return;
    }

    throw new AppError(`Unsupported format: ${format}. Use format=docx`, 400);
  } catch (error) {
    next(error);
  }
};

/**
 * Stream handbook generation progress
 */
export const streamHandbookProgress = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    setupSSE(res);

    req.on('close', () => {
      res.end();
    });

    // Poll for updates
    const interval = setInterval(async () => {
      const { data, error } = await supabase
        .from('handbooks')
        .select('*')
        .eq('id', id)
        .eq('user_id', userId)
        .single();

      if (error || !data) {
        clearInterval(interval);
        sendSSEError(res, new AppError('Handbook not found', 404));
        return;
      }

      sendSSE(res, 'progress', {
        status: data.status,
        progress: data.progress_percent,
        currentSection: data.current_section,
        content: data.content,
      });

      if (data.status === 'completed' || data.status === 'failed') {
        clearInterval(interval);
        sendSSE(res, 'complete', { handbook: data });
        res.end();
      }
    }, 1000); // Poll every second

    // Cleanup on disconnect
    req.on('close', () => {
      clearInterval(interval);
    });
  } catch (error) {
    sendSSEError(res, error);
  }
};
