-- OYLAN AI — Migration 003: Educational Intelligence (Non-destructive & Reversible)
-- ЕСКЕРТУ: Қолданыстағы ешбір кесте жойылмайды!

CREATE TABLE IF NOT EXISTS learning_profiles (
  user_id UUID PRIMARY KEY REFERENCES oylan_users(id) ON DELETE CASCADE,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 11),
  preferred_language VARCHAR(8) NOT NULL DEFAULT 'kk' CHECK (preferred_language IN ('kk', 'ru')),
  mastery_level VARCHAR(24) NOT NULL DEFAULT 'developing'
    CHECK (mastery_level IN ('foundational', 'developing', 'proficient', 'advanced')),
  frequent_mistakes JSONB NOT NULL DEFAULT '{}'::jsonb,
  mastered_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  difficult_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_learning_session TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS learning_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  subject VARCHAR(80) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  tutoring_state VARCHAR(32) NOT NULL DEFAULT 'IDLE',
  hint_level SMALLINT NOT NULL DEFAULT 0 CHECK (hint_level BETWEEN 0 AND 3),
  active_problem_raw TEXT,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  hints_given INTEGER NOT NULL DEFAULT 0,
  formula_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  awaiting_unit_only BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_learning_sessions_user ON learning_sessions(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS problem_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key VARCHAR(120) UNIQUE, -- duplicate event protection
  session_id UUID NOT NULL REFERENCES learning_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  subject VARCHAR(80) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  status VARCHAR(24) NOT NULL CHECK (status IN ('correct', 'intermediate', 'wrong', 'unverified')),
  error_code VARCHAR(40),
  hints_used SMALLINT NOT NULL DEFAULT 0,
  reasoning_provided BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_problem_attempts_user_topic ON problem_attempts(user_id, subject, topic);

CREATE TABLE IF NOT EXISTS hint_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES learning_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  topic VARCHAR(180) NOT NULL,
  hint_level SMALLINT NOT NULL CHECK (hint_level BETWEEN 1 AND 3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hint_events_user ON hint_events(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS topic_mastery (
  user_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  subject VARCHAR(80) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  alpha NUMERIC(8, 3) NOT NULL DEFAULT 1.0,
  beta NUMERIC(8, 3) NOT NULL DEFAULT 1.0,
  independent_correct INTEGER NOT NULL DEFAULT 0,
  guided_correct INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  delayed_correct INTEGER NOT NULL DEFAULT 0,
  review_streak INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'learning'
    CHECK (status IN ('learning', 'practising', 'mastered')),
  last_success_at TIMESTAMPTZ,
  next_review_at DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, subject, topic)
);

CREATE TABLE IF NOT EXISTS mistake_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  subject VARCHAR(80) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  error_code VARCHAR(40) NOT NULL
    CHECK (error_code IN (
      'CONCEPT_ERROR', 'FORMULA_ERROR', 'CALCULATION_ERROR', 'UNIT_ERROR',
      'LOGIC_ERROR', 'SIGN_ERROR', 'READING_ERROR', 'LANGUAGE_ERROR',
      'INCOMPLETE_ANSWER', 'UNKNOWN_ERROR'
    )),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mistake_history_user ON mistake_history(user_id, error_code);

CREATE TABLE IF NOT EXISTS teacher_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 11),
  join_code VARCHAR(12) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS class_members (
  class_id UUID NOT NULL REFERENCES teacher_classes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (class_id, student_id)
);
