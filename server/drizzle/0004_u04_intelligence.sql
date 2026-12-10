-- U04 Intelligence Engine durable tables (optional when DATABASE_URL set).
-- File-backed chat/memory remain authoritative in local/dev until cutover.

CREATE TABLE IF NOT EXISTS chat_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  space_id uuid NOT NULL,
  title text NOT NULL DEFAULT '新对话',
  model_preferred text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chat_sessions_user_space_idx
  ON chat_sessions (user_id, space_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  space_id uuid NOT NULL,
  role text NOT NULL,
  content text NOT NULL,
  model text,
  source text,
  request_id text,
  parent_message_id uuid,
  branch_id text,
  ui_plan_json text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chat_messages_session_idx
  ON chat_messages (session_id, created_at);

CREATE TABLE IF NOT EXISTS ai_usage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  space_id uuid NOT NULL,
  provider_kind text NOT NULL,
  model text NOT NULL,
  request_id text,
  conversation_id text,
  ok boolean NOT NULL,
  latency_ms integer,
  prompt_tokens integer,
  completion_tokens integer,
  total_tokens integer,
  usage_unknown boolean NOT NULL DEFAULT true,
  cost_basis text NOT NULL DEFAULT 'unknown',
  estimated_cost_usd double precision,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ai_usage_user_day_idx
  ON ai_usage_events (user_id, space_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ai_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  space_id uuid NOT NULL,
  kind text NOT NULL,
  label text NOT NULL,
  base_url text NOT NULL,
  api_key_enc text,
  enabled boolean NOT NULL DEFAULT true,
  trusted_local boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS personal_memories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  space_id uuid NOT NULL,
  content text NOT NULL,
  purpose text NOT NULL DEFAULT 'general',
  sensitivity text NOT NULL DEFAULT 'medium',
  status text NOT NULL DEFAULT 'confirmed',
  source text NOT NULL DEFAULT 'user',
  epistemic text NOT NULL DEFAULT 'user_fact',
  allow_for_ai boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

CREATE INDEX IF NOT EXISTS personal_memories_space_idx
  ON personal_memories (space_id, status, updated_at DESC);
