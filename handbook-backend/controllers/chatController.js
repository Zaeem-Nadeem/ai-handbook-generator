import { supabase } from '../config/supabase.js';
import { generateChatResponse, streamChatResponse } from '../services/chatService.js';
import { recordAnalytics } from '../services/analyticsService.js';
import { sendSSE, sendSSEError, setupSSE } from '../utils/streamHelper.js';
import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../middleware/logger.js';

// ─── Helpers ──────────────────────────────────────────────────────────────

const getOrCreateConversation = async (userId, conversationId, documentIds) => {
  if (conversationId) {
    const { data, error } = await supabase
      .from('conversations')
      .select('*')
      .eq('id', conversationId)
      .eq('user_id', userId)
      .single();
    if (error || !data) throw new AppError('Conversation not found', 404);
    return data;
  }

  const { data, error } = await supabase
    .from('conversations')
    .insert({ user_id: userId, document_ids: documentIds || [] })
    .select()
    .single();
  if (error) throw new AppError(`Failed to create conversation: ${error.message}`, 500);
  return data;
};

const saveMessage = async (conversationId, role, content) => {
  const { error } = await supabase
    .from('messages')
    .insert({ conversation_id: conversationId, role, content });
  if (error) logger.error('Failed to save message', { error: error.message });
};

// ─── Controllers ──────────────────────────────────────────────────────────

/**
 * POST /api/chat/message — non-streaming chat with full response
 */
export const sendMessage = async (req, res, next) => {
  try {
    const userId = req.user.id;
    // Normalize null to undefined for consistency
    const { message, conversationId: rawConversationId, documentIds: rawDocumentIds } = req.body;
    const conversationId = rawConversationId ?? undefined;
    const documentIds = rawDocumentIds ?? undefined;

    const conversation = await getOrCreateConversation(userId, conversationId, documentIds);
    await saveMessage(conversation.id, 'user', message);

    const result = await generateChatResponse(
      message,
      conversation.document_ids?.length ? conversation.document_ids : documentIds,
      userId
    );

    await saveMessage(conversation.id, 'assistant', result.response);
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
      tokens: { input: result.inputTokens, output: result.outputTokens },
      cost: result.cost,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/chat/stream — SSE streaming chat response.
 * Wires req.on('close') → AbortController so Gemini stops generating
 * when the client disconnects.
 */
export const streamMessage = async (req, res, next) => {
  const controller = new AbortController();

  try {
    const userId = req.user.id;
    // Normalize null to undefined for consistency
    const { message, conversationId: rawConversationId, documentIds: rawDocumentIds } = req.body;
    const conversationId = rawConversationId ?? undefined;
    const documentIds = rawDocumentIds ?? undefined;

    setupSSE(res);

    // Abort Gemini stream when client disconnects
    req.on('close', () => {
      controller.abort();
      res.end();
    });

    const conversation = await getOrCreateConversation(userId, conversationId, documentIds);
    await saveMessage(conversation.id, 'user', message);

    let fullResponse = '';
    const docIds = conversation.document_ids?.length ? conversation.document_ids : documentIds;

    for await (const chunk of streamChatResponse(message, docIds, controller.signal)) {
      if (controller.signal.aborted) break;

      if (chunk.type === 'text') {
        fullResponse += chunk.content;
        sendSSE(res, 'message', { content: chunk.content });
      } else if (chunk.type === 'error') {
        sendSSEError(res, new Error(chunk.content));
        return;
      }
    }

    if (fullResponse) {
      await saveMessage(conversation.id, 'assistant', fullResponse);
    }

    sendSSE(res, 'complete', { conversationId: conversation.id });
    res.end();
  } catch (error) {
    if (!res.headersSent) sendSSEError(res, error);
    else next(error);
  }
};

/**
 * GET /api/chat/:conversationId/history — load persistent chat history
 */
export const getHistory = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { conversationId } = req.params;

    // Verify ownership
    const { data: conv, error: convError } = await supabase
      .from('conversations')
      .select('id')
      .eq('id', conversationId)
      .eq('user_id', userId)
      .single();

    if (convError || !conv) throw new AppError('Conversation not found', 404);

    const { data: messages, error } = await supabase
      .from('messages')
      .select('id, role, content, created_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) throw new AppError(`Failed to fetch messages: ${error.message}`, 500);

    res.json({ conversationId, messages: messages || [] });
  } catch (error) {
    next(error);
  }
};
