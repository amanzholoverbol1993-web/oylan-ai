-- OYLAN AI — Толық PostgreSQL схемасы (миграция 001)
-- Рөлдік қолжетімділік, жеке кітапхана, диагностика, 10 бекіту тапсырмасы, мұғалім кабинеті, қауіпсіздік

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1) Пайдаланушылар және рөлдер
CREATE TABLE IF NOT EXISTS oylan_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role VARCHAR(20) NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher', 'admin')),
  nickname VARCHAR(80) NOT NULL,
  grade SMALLINT CHECK (grade BETWEEN 1 AND 11),
  language VARCHAR(8) NOT NULL DEFAULT 'kk' CHECK (language IN ('kk', 'ru')),
  password_hash TEXT, -- тек teacher/admin рөлдері үшін
  consent_source VARCHAR(20) CHECK (consent_source IN ('parent', 'school')),
  consent_given_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2) Оқушы профилі: қызығушылықтар, түсіндіру стилі, 6 дағды бағдары
CREATE TABLE IF NOT EXISTS oylan_profiles (
  user_id UUID PRIMARY KEY REFERENCES oylan_users(id) ON DELETE CASCADE,
  interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  explanation_style VARCHAR(24) NOT NULL DEFAULT 'step_by_step',
  diagnostic_done BOOLEAN NOT NULL DEFAULT FALSE,
  skill_scores JSONB NOT NULL DEFAULT '{"logic":50,"reading":50,"math_literacy":50,"pattern":50,"spatial":50,"cause_effect":50}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3) Мұғалім сыныптары
CREATE TABLE IF NOT EXISTS oylan_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 11),
  join_code VARCHAR(12) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS oylan_class_members (
  class_id UUID NOT NULL REFERENCES oylan_classes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (class_id, student_id)
);

-- 4) Жеке кітапхана / сабақтар
CREATE TABLE IF NOT EXISTS oylan_lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  subject VARCHAR(80) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 11),
  task_type VARCHAR(60) NOT NULL,
  initial_question TEXT NOT NULL,
  latest_explanation TEXT,
  visual_spec JSONB,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  solved BOOLEAN NOT NULL DEFAULT FALSE,
  mastery_percent SMALLINT NOT NULL DEFAULT 0 CHECK (mastery_percent BETWEEN 0 AND 100),
  favorite BOOLEAN NOT NULL DEFAULT FALSE,
  personal_note TEXT NOT NULL DEFAULT '',
  next_review_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lessons_user ON oylan_lessons(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_lessons_subject ON oylan_lessons(user_id, subject);

-- 5) Сабақ хабарламалары (оқушыға тиесілі, мұғалімге қажетсіз жарияланбайды!)
CREATE TABLE IF NOT EXISTS oylan_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id UUID NOT NULL REFERENCES oylan_lessons(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  role VARCHAR(16) NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  skills_used JSONB NOT NULL DEFAULT '[]'::jsonb,
  visual_spec JSONB,
  has_image BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6) Талпыныстар мен қателер (11 санат бойынша)
CREATE TABLE IF NOT EXISTS oylan_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id UUID NOT NULL REFERENCES oylan_lessons(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  status VARCHAR(24) NOT NULL CHECK (status IN ('correct', 'intermediate', 'wrong', 'unverified')),
  error_category VARCHAR(80),
  knowledge_penalty BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7) 10 бейімделген бекіту тапсырмаларының нәтижесі (тарих сақталады!)
CREATE TABLE IF NOT EXISTS oylan_practice_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id UUID REFERENCES oylan_lessons(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  subject VARCHAR(80) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  total_tasks SMALLINT NOT NULL DEFAULT 10,
  completed_tasks SMALLINT NOT NULL DEFAULT 0,
  correct_first_try SMALLINT NOT NULL DEFAULT 0,
  independent_count SMALLINT NOT NULL DEFAULT 0,
  hints_used_total SMALLINT NOT NULL DEFAULT 0,
  mastery_percent SMALLINT NOT NULL DEFAULT 0,
  main_error_type VARCHAR(80),
  next_review_date DATE,
  records_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8) Мұғалім тапсырмалары
CREATE TABLE IF NOT EXISTS oylan_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES oylan_classes(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  prompt TEXT NOT NULL,
  due_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9) Күндік сұраныс шегі және API шығын/кідіріс журналы (құпия кілттерсіз!)
CREATE TABLE IF NOT EXISTS oylan_daily_quota (
  user_id UUID NOT NULL REFERENCES oylan_users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);

CREATE TABLE IF NOT EXISTS oylan_api_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES oylan_users(id) ON DELETE SET NULL,
  model VARCHAR(80) NOT NULL,
  latency_ms INTEGER NOT NULL,
  approx_tokens INTEGER NOT NULL,
  approx_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0,
  ok BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
