'use client';

import { useState, useRef, useEffect } from 'react';
import { readSSEStream } from '@/lib/streamReader';
import { supabase } from '@/lib/supabaseClient';
import { Message } from '@/types';

interface ChatWindowProps {
  documentIds?: string[];
}

export function ChatWindow({ documentIds = [] }: ChatWindowProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput('');
    setLoading(true);

    // Add user message to UI
    const newUserMessage: Message = {
      id: Date.now().toString(),
      conversation_id: conversationId || '',
      role: 'user',
      content: userMessage,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, newUserMessage]);

    let assistantContent = '';

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3002';
      const { data: { session } } = await supabase.auth.getSession();

      await readSSEStream(
        `${apiUrl}/api/chat/stream`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: userMessage,
            conversationId,
            documentIds,
          }),
          getAuthToken: async () => {
            const { data: { session } } = await supabase.auth.getSession();
            return session?.access_token || null;
          },
        },
        (data) => {
          if (data.content) {
            assistantContent += data.content;

            // Update or create assistant message
            setMessages((prev) => {
              const lastMessage = prev[prev.length - 1];
              if (lastMessage?.role === 'assistant' && lastMessage.id.startsWith('temp-')) {
                return [
                  ...prev.slice(0, -1),
                  { ...lastMessage, content: assistantContent },
                ];
              }
              return [
                ...prev,
                {
                  id: `temp-${Date.now()}`,
                  conversation_id: conversationId || '',
                  role: 'assistant',
                  content: assistantContent,
                  created_at: new Date().toISOString(),
                },
              ];
            });
          }

          if (data.conversationId) {
            setConversationId(data.conversationId);
          }
        },
        (error) => {
          console.error('Stream error:', error);
          setLoading(false);
        },
        () => {
          setLoading(false);
        }
      );
    } catch (error: any) {
      console.error('Chat error:', error);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          conversation_id: conversationId || '',
          role: 'assistant',
          content: `Error: ${error.message || 'Failed to get response'}`,
          created_at: new Date().toISOString(),
        },
      ]);
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-full">
      <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-700">Chat with Documents</h3>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#137fec]/10 flex items-center justify-center text-[#137fec]">
              <span className="material-symbols-outlined text-2xl">chat</span>
            </div>
            <p className="text-sm">Start a conversation by asking a question about your documents.</p>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-2xl px-5 py-3 text-sm leading-relaxed ${message.role === 'user'
                  ? 'bg-[#137fec] text-white rounded-tr-sm'
                  : 'bg-slate-100 text-slate-700 rounded-tl-sm border border-slate-200'
                }`}
            >
              {message.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-slate-100 text-slate-700 rounded-2xl rounded-tl-sm px-5 py-3 text-sm flex items-center gap-2 border border-slate-200">
              <span className="material-symbols-outlined animate-spin text-slate-400">sync</span>
              <span className="text-slate-500">Thinking...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 border-t border-slate-100 bg-white">
        <div className="relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask a question..."
            className="w-full pl-5 pr-14 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#137fec]/50 focus:border-[#137fec] placeholder:text-slate-400 transition-all outline-none text-sm"
            disabled={loading}
          />
          <button
            onClick={handleSend}
            disabled={loading || !input.trim()}
            className="absolute right-2 p-2 bg-[#137fec] text-white rounded-lg hover:bg-[#137fec]/90 disabled:opacity-50 disabled:hover:bg-[#137fec] transition-colors shadow-sm flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-lg">send</span>
          </button>
        </div>
      </div>
    </div>
  );
}
