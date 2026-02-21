-- Migration script to ensure embedding dimensions are 768
-- This ensures compatibility with HNSW index (max 2000 dimensions)
-- Run this in your Supabase SQL Editor if you have existing data

-- Step 1: Drop the existing index
DROP INDEX IF EXISTS chunks_embedding_hnsw_idx;

-- Step 2: Drop the existing function
DROP FUNCTION IF EXISTS match_chunks(vector(3072), INT, UUID[]);
DROP FUNCTION IF EXISTS match_chunks(vector(768), INT, UUID[]);

-- Step 3: Delete existing chunks (they need to be regenerated with 768 dimensions)
-- Note: This is necessary because existing chunks have 3072 dimensions
DELETE FROM chunks;

-- Step 4: Alter the chunks table to ensure 768 dimensions
ALTER TABLE chunks ALTER COLUMN embedding TYPE vector(768);

-- Step 5: Recreate the index
CREATE INDEX chunks_embedding_hnsw_idx ON chunks USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);

-- Step 6: Recreate the function with 768 dimensions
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
