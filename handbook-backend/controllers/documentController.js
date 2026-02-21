import { supabase } from '../config/supabase.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * Get user's documents
 */
export const getDocuments = async (req, res, next) => {
  try {
    const userId = req.user.id;
    
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    
    if (error) {
      throw new AppError(`Failed to fetch documents: ${error.message}`, 500);
    }
    
    res.json({ documents: data || [] });
  } catch (error) {
    next(error);
  }
};

/**
 * Get single document
 */
export const getDocument = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();
    
    if (error || !data) {
      throw new AppError('Document not found', 404);
    }
    
    res.json({ document: data });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete document
 */
export const deleteDocument = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    
    // Verify ownership
    const { data: document, error: fetchError } = await supabase
      .from('documents')
      .select('id')
      .eq('id', id)
      .eq('user_id', userId)
      .single();
    
    if (fetchError || !document) {
      throw new AppError('Document not found', 404);
    }
    
    // Delete (cascade will handle chunks)
    const { error: deleteError } = await supabase
      .from('documents')
      .delete()
      .eq('id', id);
    
    if (deleteError) {
      throw new AppError(`Failed to delete document: ${deleteError.message}`, 500);
    }
    
    res.json({ message: 'Document deleted successfully' });
  } catch (error) {
    next(error);
  }
};
