-- =====================================================
-- OYLAN (1-кезең) — PostgreSQL дерекқор схемасы
-- Тек қажетті дерек сақталады: аты, сыныбы, тақырыптар.
-- Дауыс жазбасы, мекенжай, телефон сақталмайды!
-- =====================================================

create extension if not exists "pgcrypto";

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  grade integer not null check (grade between 1 and 11),
  consent_given boolean not null default false check (consent_given = true),
  consent_source text not null check (consent_source in ('parent', 'school')),
  created_at timestamptz not null default now()
);

create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  topic text,
  failed_attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  has_image boolean not null default false,
  skills_used text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists daily_usage (
  user_id uuid not null references users(id) on delete cascade,
  usage_date date not null default current_date,
  request_count integer not null default 0,
  primary key (user_id, usage_date)
);

create index if not exists idx_conversations_user on conversations(user_id, updated_at desc);
create index if not exists idx_messages_conversation on messages(conversation_id, created_at asc);
