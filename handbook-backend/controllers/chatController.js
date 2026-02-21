import { supabase } from '../config/supabase.js';
import { generateChatResponse, streamChatResponse } from '../services/chatService.js';
import { recordAnalytics } from '../services/analyticsService.js';
import { sendSSE, sendSSEError, setupSSE } from '../utils/streamHelper.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * Send chat message (non-streaming)
 */
export const sendMessage = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { message, conversationId, documentIds } = req.body;
    
    // Get or create conversation
    let conversation;
    if (conversationId) {
      const { data, error } = await supabase
        .from('conversations')
        .select('*')
        .eq('id', conversationId)
        .eq('user_id', userId)
        .single();
      
      if (error || !data) {
        throw new AppError('Conversation not found', 404);
      }
      conversation = data;
    } else {
      const { data, error } = await supabase
        .from('conversations')
        .insert({
          user_id: userId,
          document_ids: documentIds || [],
        })
        .select()
        .single();
      
      if (error) {
        throw new AppError(`Failed to create conversation: ${error.message}`, 500);
      }
      conversation = data;
    }
    
    // Save user message
    await supabase
      .from('messages')
      .insert({
        conversation_id: conversation.id,
        role: 'user',
        content: message,
      });
    
    // Generate response
    const result = await generateChatResponse(
      message,
      conversation.document_ids || documentIds,
      userId
    );
    
    // Save assistant message
    await supabase
      .from('messages')
      .insert({
        conversation_id: conversation.id,
        role: 'assistant',
        content: result.response,
      });
    
    // Record analytics
    await recordAnalytics({
      userId,
      operationType: 'chat',
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      cost: result.cost,
      latencyMs: result.latencyMs,
      success: result.success,
      errorReason: result.errorReason,
    });
    
    res.json({
      conversationId: conversation.id,
      response: result.response,
      tokens: {
        input: result.inputTokens,
        output: result.outputTokens,
      },
      cost: result.cost,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Stream chat message (SSE)
 */
export const streamMessage = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { message, conversationId, documentIds } = req.body;
    
    setupSSE(res);
    
    // Handle client disconnect
    req.on('close', () => {
      res.end();
    });
    
    // Get or create conversation
    let conversation;
    if (conversationId) {
      const { data, error } = await supabase
        .from('conversations')
        .select('*')
        .eq('id', conversationId)
        .eq('user_id', userId)
        .single();
      
      if (error || !data) {
        sendSSEError(res, new AppError('Conversation not found', 404));
        return;
      }
      conversation = data;
    } else {
      const { data, error } = await supabase
        .from('conversations')
        .insert({
          user_id: userId,
          document_ids: documentIds || [],
        })
        .select()
        .single();
      
      if (error) {
        sendSSEError(res, new AppError(`Failed to create conversation: ${error.message}`, 500));
        return;
      }
      conversation = data;
    }
    
    // Save user message
    await supabase
      .from('messages')
      .insert({
        conversation_id: conversation.id,
        role: 'user',
        content: message,
      });
    
    // Stream response
    let fullResponse = '';
    for await (const chunk of streamChatResponse(message, conversation.document_ids || documentIds)) {
      if (chunk.type === 'text') {
        fullResponse += chunk.content;
        sendSSE(res, 'message', { content: chunk.content });
      } else if (chunk.type === 'error') {
        sendSSEError(res, new Error(chunk.content));
        return;
      }
    }
    
    // Save assistant message
    await supabase
      .from('messages')
      .insert({
        conversation_id: conversation.id,
        role: 'assistant',
        content: fullResponse,
      });
    
    sendSSE(res, 'complete', { conversationId: conversation.id });
    res.end();
  } catch (error) {
    sendSSEError(res, error);
  }
};
