-- I03: identity center, session metadata, migration jobs
-- Compatible with 0001/0002; safe with IF NOT EXISTS / ADD COLUMN IF NOT EXISTS.

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "avatar_emoji" text,
  ADD COLUMN IF NOT EXISTS "updated_at" timestamptz DEFAULT now() NOT NULL;

ALTER TABLE "sessions"
  ADD COLUMN IF NOT EXISTS "user_agent" text,
  ADD COLUMN IF NOT EXISTS "client_label" text,
  ADD COLUMN IF NOT EXISTS "last_seen_at" timestamptz DEFAULT now();

CREATE TABLE IF NOT EXISTS "migration_jobs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "source_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "source_space_id" uuid NOT NULL REFERENCES "spaces"("id") ON DELETE CASCADE,
  "target_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "target_space_id" uuid NOT NULL REFERENCES "spaces"("id") ON DELETE CASCADE,
  "status" text NOT NULL DEFAULT 'draft',
  -- draft | previewed | planned | executing | completed | failed | cancelled
  "categories_json" text NOT NULL DEFAULT '[]',
  "conflict_policy_json" text NOT NULL DEFAULT '{}',
  "preview_json" text,
  "result_json" text,
  "idempotency_key" text NOT NULL,
  "error_code" text,
  "source_disposition" text NOT NULL DEFAULT 'retain',
  -- retain | wipe_after_success (only after explicit confirm)
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "completed_at" timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS "migration_jobs_idempotency_uidx"
  ON "migration_jobs" ("idempotency_key");

CREATE INDEX IF NOT EXISTS "migration_jobs_target_idx"
  ON "migration_jobs" ("target_user_id", "created_at");

CREATE INDEX IF NOT EXISTS "sessions_user_idx"
  ON "sessions" ("user_id");
