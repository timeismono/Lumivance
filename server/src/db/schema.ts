import {
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';

/** Minimal durable test resource for P06/P07 — not a production personal data table. */
export const devRecords = pgTable('dev_records', {
  id: uuid('id').defaultRandom().primaryKey(),
  requestId: text('request_id').notNull(),
  note: text('note').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  kind: text('kind').notNull(), // guest | registered
  status: text('status').notNull().default('active'), // active | disabled
  displayName: text('display_name'),
  avatarEmoji: text('avatar_emoji'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const spaces = pgTable('spaces', {
  id: uuid('id').defaultRandom().primaryKey(),
  kind: text('kind').notNull(), // personal | shared
  ownerUserId: uuid('owner_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const memberships = pgTable(
  'memberships',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    spaceId: uuid('space_id').notNull(),
    userId: uuid('user_id').notNull(),
    role: text('role').notNull(), // owner | member
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('memberships_space_user_uidx').on(t.spaceId, t.userId)],
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull(),
    tokenHash: text('token_hash').notNull(),
    kind: text('kind').notNull().default('access'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    userAgent: text('user_agent'),
    clientLabel: text('client_label'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('sessions_token_hash_idx').on(t.tokenHash),
    index('sessions_user_idx').on(t.userId),
  ],
);

export const migrationJobs = pgTable(
  'migration_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sourceUserId: uuid('source_user_id').notNull(),
    sourceSpaceId: uuid('source_space_id').notNull(),
    targetUserId: uuid('target_user_id').notNull(),
    targetSpaceId: uuid('target_space_id').notNull(),
    status: text('status').notNull().default('draft'),
    categoriesJson: text('categories_json').notNull().default('[]'),
    conflictPolicyJson: text('conflict_policy_json').notNull().default('{}'),
    previewJson: text('preview_json'),
    resultJson: text('result_json'),
    idempotencyKey: text('idempotency_key').notNull(),
    errorCode: text('error_code'),
    sourceDisposition: text('source_disposition').notNull().default('retain'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('migration_jobs_idempotency_uidx').on(t.idempotencyKey),
    index('migration_jobs_target_idx').on(t.targetUserId, t.createdAt),
  ],
);

export const identityCredentials = pgTable(
  'identity_credentials',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull(),
    provider: text('provider').notNull(), // email | password | phone | passkey | oauth_*
    identifier: text('identifier').notNull(),
    identifierDisplay: text('identifier_display'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    metaJson: text('meta_json'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('identity_credentials_provider_identifier_uidx').on(
      t.provider,
      t.identifier,
    ),
    index('identity_credentials_user_idx').on(t.userId),
  ],
);

export const otpChallenges = pgTable(
  'otp_challenges',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    purpose: text('purpose').notNull(), // login | recovery
    emailNormalized: text('email_normalized').notNull(),
    codeHash: text('code_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    attemptCount: integer('attempt_count').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    resendAvailableAt: timestamp('resend_available_at', { withTimezone: true }).notNull(),
    clientIp: text('client_ip'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('otp_challenges_email_created_idx').on(t.emailNormalized, t.createdAt)],
);

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sessionId: uuid('session_id').notNull(),
    userId: uuid('user_id').notNull(),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    replacedBy: uuid('replaced_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('refresh_tokens_hash_uidx').on(t.tokenHash),
    index('refresh_tokens_user_idx').on(t.userId),
  ],
);

export const authAudit = pgTable(
  'auth_audit',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventType: text('event_type').notNull(),
    userId: uuid('user_id'),
    emailNormalized: text('email_normalized'),
    clientIp: text('client_ip'),
    userAgent: text('user_agent'),
    detail: text('detail'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('auth_audit_created_idx').on(t.createdAt)],
);
