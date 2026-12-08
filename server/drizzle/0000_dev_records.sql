CREATE TABLE IF NOT EXISTS "dev_records" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "request_id" text NOT NULL,
  "note" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
