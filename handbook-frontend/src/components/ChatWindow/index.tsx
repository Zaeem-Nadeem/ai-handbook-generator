'use client';

import { useState, useRef, useEffect } from 'react';
import apiClient from '@/lib/axios';
import { readSSEStream } from '@/lib/streamReader';
import { supabase } from '@/lib/supabaseClient';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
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
              // Check if last message is a temporary assistant message (streaming)
              if (lastMessage?.role === 'assistant' && lastMessage.id.startsWith('temp-')) {
                // Update existing streaming message
                return [
                  ...prev.slice(0, -1),
                  { ...lastMessage, content: assistantContent },
                ];
              }
              // Create new assistant message if it doesn't exist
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
    <Card className="h-[600px] flex flex-col">
      <h3 className="text-xl font-semibold mb-4">Chat with Documents</h3>
      
      <div className="flex-1 overflow-y-auto space-y-4 mb-4">
        {messages.length === 0 && (
          <div className="text-center text-gray-500 py-8">
            Start a conversation by asking a question about your documents.
          </div>
        )}
        
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-lg p-3 ${
                message.role === 'user'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-800'
              }`}
            >
              {message.content}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Ask a question..."
          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          disabled={loading}
        />
        <Button onClick={handleSend} disabled={loading || !input.trim()}>
          Send
        </Button>
      </div>
    </Card>
  );
}
