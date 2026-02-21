export interface User {
  id: string;
  email: string;
}

export interface Document {
  id: string;
  user_id: string;
  name: string;
  size: number;
  page_count: number | null;
  status: string;
  created_at: string;
}

export interface Conversation {
  id: string;
  user_id: string;
  document_ids: string[];
  created_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface Handbook {
  id: string;
  user_id: string;
  document_ids: string[];
  title: string | null;
  content: string | null;
  word_count: number | null;
  current_section: number;
  progress_percent: number;
  status: 'pending' | 'generating' | 'completed' | 'failed';
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface Analytics {
  id: string;
  user_id: string;
  operation_type: 'chat' | 'handbook' | 'embedding';
  input_tokens: number;
  output_tokens: number;
  estimated_cost_usd: number;
  latency_ms: number;
  success: boolean;
  error_reason: string | null;
  created_at: string;
}
