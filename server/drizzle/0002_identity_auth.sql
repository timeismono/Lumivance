-- I02: durable identity auth (credentials, OTP, refresh, audit)
-- Compatible with 0001_identity.sql; safe to re-run with IF NOT EXISTS.

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "status" text NOT NULL DEFAULT 'active';

ALTER TABLE "sessions"
  ADD COLUMN IF NOT EXISTS "kind" text NOT NULL DEFAULT 'access';

CREATE TABLE IF NOT EXISTS "identity_credentials" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "provider" text NOT NULL,
  "identifier" text NOT NULL,
  "identifier_display" text,
  "verified_at" timestamptz,
  "meta_json" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "identity_credentials_provider_identifier_uidx"
  ON "identity_credentials" ("provider", "identifier");

CREATE INDEX IF NOT EXISTS "identity_credentials_user_idx"
  ON "identity_credentials" ("user_id");

CREATE TABLE IF NOT EXISTS "otp_challenges" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "purpose" text NOT NULL,
  "email_normalized" text NOT NULL,
  "code_hash" text NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "consumed_at" timestamptz,
  "attempt_count" integer NOT NULL DEFAULT 0,
  "max_attempts" integer NOT NULL DEFAULT 5,
  "resend_available_at" timestamptz NOT NULL,
  "client_ip" text,
  "user_agent" text,
  "created_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "otp_challenges_email_created_idx"
  ON "otp_challenges" ("email_normalized", "created_at");

CREATE TABLE IF NOT EXISTS "refresh_tokens" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "session_id" uuid NOT NULL REFERENCES "sessions"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "token_hash" text NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "revoked_at" timestamptz,
  "replaced_by" uuid,
  "created_at" timestamptz DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "refresh_tokens_hash_uidx"
  ON "refresh_tokens" ("token_hash");

CREATE INDEX IF NOT EXISTS "refresh_tokens_user_idx"
  ON "refresh_tokens" ("user_id");

CREATE TABLE IF NOT EXISTS "auth_audit" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "event_type" text NOT NULL,
  "user_id" uuid,
  "email_normalized" text,
  "client_ip" text,
  "user_agent" text,
  "detail" text,
  "created_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "auth_audit_created_idx"
  ON "auth_audit" ("created_at");

CREATE INDEX IF NOT EXISTS "sessions_token_hash_idx"
  ON "sessions" ("token_hash");
