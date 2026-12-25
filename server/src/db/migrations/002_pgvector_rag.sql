-- OYLAN AI — Білім қоры (RAG) және міндетті емес pgvector миграциясы (002)
-- ЕСКЕРТУ: pgvector расширениесі PostgreSQL серверінде орнатылған болса ғана іске қосылады.

-- CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS oylan_knowledge_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 11),
  topic VARCHAR(180) NOT NULL,
  learning_objective TEXT NOT NULL DEFAULT '',
  source VARCHAR(200) NOT NULL,
  version VARCHAR(30) NOT NULL DEFAULT '1.0',
  format VARCHAR(12) NOT NULL CHECK (format IN ('txt', 'pdf', 'docx')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS oylan_knowledge_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES oylan_knowledge_documents(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  -- pgvector қосылғанда осы бағанды іске қосыңыз:
  -- embedding vector(768),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kb_doc ON oylan_knowledge_chunks(document_id, chunk_index);
CREATE INDEX IF NOT EXISTS idx_kb_subject_grade ON oylan_knowledge_documents(subject, grade);
