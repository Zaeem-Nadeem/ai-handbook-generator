-- Extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Documents
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, 
  name TEXT NOT NULL,
  size INTEGER NOT NULL,
  page_count INTEGER,
  status TEXT DEFAULT 'processing',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX documents_user_idx ON documents(user_id);

-- Chunks with embeddings
CREATE TABLE chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  chunk_index INTEGER NOT NULL, 
  token_count INTEGER,
  metadata JSONB DEFAULT '{}',
  embedding vector(768),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX chunks_embedding_hnsw_idx ON chunks USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX chunks_document_id_idx ON chunks(document_id);

-- Conversations
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, 
  document_ids UUID[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX conversations_user_idx ON conversations(user_id);

-- Messages
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Handbooks
CREATE TABLE handbooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, 
  document_ids UUID[] DEFAULT '{}',
  title TEXT,
  content TEXT,
  word_count INTEGER,
  current_section INTEGER DEFAULT 0,    
  progress_percent INTEGER DEFAULT 0,   
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','generating','completed','failed')),
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
CREATE INDEX handbooks_user_idx ON handbooks(user_id);

-- Analytics & Cost Tracking
CREATE TABLE analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  operation_type TEXT NOT NULL, -- 'chat' | 'handbook' | 'embedding'
  input_tokens INTEGER DEFAULT 0,
  output_tokens INTEGER DEFAULT 0,
  estimated_cost_usd DECIMAL(10, 6) DEFAULT 0.0,
  latency_ms INTEGER,
  success BOOLEAN DEFAULT true,
  error_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Match chunks function
CREATE OR REPLACE FUNCTION match_chunks(
  query_embedding vector(768),
  match_count INT,
  filter_document_ids UUID[]
)
RETURNS TABLE(id UUID, content TEXT, document_id UUID, similarity FLOAT)
LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  SELECT c.id, c.content, c.document_id,
         1 - (c.embedding <=> query_embedding) AS similarity
  FROM chunks c
  WHERE (
    filter_document_ids IS NULL 
    OR c.document_id = ANY(filter_document_ids)
  )
  ORDER BY c.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;
