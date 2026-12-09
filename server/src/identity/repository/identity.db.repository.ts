import { and, desc, eq, gt, isNull, ne, sql } from 'drizzle-orm';
import { getDb } from '../../db/client';
import {
  authAudit,
  identityCredentials,
  memberships,
  migrationJobs,
  otpChallenges,
  refreshTokens,
  sessions,
  spaces,
  users,
} from '../../db/schema';
import { hashToken, randomToken } from '../crypto/tokens';
import { AuthPolicy } from '../policy/auth.policy';

export type SessionBundle = {
  userId: string;
  spaceId: string;
  kind: 'guest' | 'registered';
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: string;
  refreshExpiresAt: string;
  sessionId: string;
};

export class IdentityDbRepository {
  async createGuest(meta?: {
    userAgent?: string;
    clientLabel?: string;
  }): Promise<SessionBundle> {
    const db = getDb();
    const accessToken = randomToken(24);
    const refreshToken = randomToken(32);
    const accessExp = new Date(Date.now() + AuthPolicy.guestAccessTtlMs);
    const refreshExp = new Date(Date.now() + AuthPolicy.refreshTtlMs);

    return db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({ kind: 'guest', status: 'active', displayName: '访客' })
        .returning();
      const [space] = await tx
        .insert(spaces)
        .values({ kind: 'personal', ownerUserId: user.id })
        .returning();
      await tx.insert(memberships).values({
        spaceId: space.id,
        userId: user.id,
        role: 'owner',
      });
      const [session] = await tx
        .insert(sessions)
        .values({
          userId: user.id,
          tokenHash: hashToken(accessToken),
          kind: 'access',
          expiresAt: accessExp,
          userAgent: meta?.userAgent?.slice(0, 400) || null,
          clientLabel: meta?.clientLabel?.slice(0, 80) || 'Android',
          lastSeenAt: new Date(),
        })
        .returning();
      await tx.insert(refreshTokens).values({
        sessionId: session.id,
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: refreshExp,
      });
      return {
        userId: user.id,
        spaceId: space.id,
        kind: 'guest' as const,
        accessToken,
        refreshToken,
        accessExpiresAt: accessExp.toISOString(),
        refreshExpiresAt: refreshExp.toISOString(),
        sessionId: session.id,
      };
    });
  }

  async resolveAccessToken(accessToken: string) {
    const db = getDb();
    const tokenHash = hashToken(accessToken);
    const rows = await db
      .select({
        sessionId: sessions.id,
        userId: sessions.userId,
        expiresAt: sessions.expiresAt,
        revokedAt: sessions.revokedAt,
        kind: users.kind,
        status: users.status,
      })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(eq(sessions.tokenHash, tokenHash))
      .limit(1);
    const row = rows[0];
    if (!row || row.revokedAt || row.expiresAt.getTime() < Date.now()) return null;
    if (row.status !== 'active') return null;
    const space = await db
      .select()
      .from(spaces)
      .where(eq(spaces.ownerUserId, row.userId))
      .limit(1);
    if (!space[0]) return null;
    return {
      sessionId: row.sessionId,
      userId: row.userId,
      spaceId: space[0].id,
      kind: row.kind as 'guest' | 'registered',
    };
  }

  async revokeAccessToken(accessToken: string): Promise<boolean> {
    const db = getDb();
    const tokenHash = hashToken(accessToken);
    const updated = await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.tokenHash, tokenHash), isNull(sessions.revokedAt)))
      .returning({ id: sessions.id });
    if (!updated[0]) return false;
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(eq(refreshTokens.sessionId, updated[0].id), isNull(refreshTokens.revokedAt)),
      );
    return true;
  }

  async canAccessSpace(userId: string, spaceId: string): Promise<boolean> {
    const db = getDb();
    const rows = await db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.userId, userId), eq(memberships.spaceId, spaceId)))
      .limit(1);
    return Boolean(rows[0]);
  }

  async countRecentOtpByEmail(email: string, since: Date): Promise<number> {
    const db = getDb();
    const rows = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(otpChallenges)
      .where(
        and(
          eq(otpChallenges.emailNormalized, email),
          gt(otpChallenges.createdAt, since),
        ),
      );
    return Number(rows[0]?.c ?? 0);
  }

  async countRecentOtpByIp(ip: string, since: Date): Promise<number> {
    const db = getDb();
    const rows = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(otpChallenges)
      .where(and(eq(otpChallenges.clientIp, ip), gt(otpChallenges.createdAt, since)));
    return Number(rows[0]?.c ?? 0);
  }

  async latestOpenChallenge(email: string, purpose: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(otpChallenges)
      .where(
        and(
          eq(otpChallenges.emailNormalized, email),
          eq(otpChallenges.purpose, purpose),
          isNull(otpChallenges.consumedAt),
        ),
      )
      .orderBy(desc(otpChallenges.createdAt))
      .limit(1);
    return rows[0] ?? null;
  }

  async insertChallenge(input: {
    purpose: string;
    emailNormalized: string;
    codeHash: string;
    expiresAt: Date;
    resendAvailableAt: Date;
    maxAttempts: number;
    clientIp?: string;
    userAgent?: string;
  }) {
    const db = getDb();
    const [row] = await db.insert(otpChallenges).values(input).returning();
    return row;
  }

  async getChallenge(id: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(otpChallenges)
      .where(eq(otpChallenges.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async bumpChallengeAttempt(id: string, attemptCount: number) {
    const db = getDb();
    await db
      .update(otpChallenges)
      .set({ attemptCount })
      .where(eq(otpChallenges.id, id));
  }

  /** @returns true if this caller won the consume race */
  async consumeChallenge(id: string): Promise<boolean> {
    const db = getDb();
    const updated = await db
      .update(otpChallenges)
      .set({ consumedAt: new Date() })
      .where(and(eq(otpChallenges.id, id), isNull(otpChallenges.consumedAt)))
      .returning({ id: otpChallenges.id });
    return updated.length > 0;
  }

  async findEmailCredential(emailNormalized: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(identityCredentials)
      .where(
        and(
          eq(identityCredentials.provider, 'email'),
          eq(identityCredentials.identifier, emailNormalized),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async createRegisteredFromEmail(emailNormalized: string, displayEmail: string) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({ kind: 'registered', status: 'active', displayName: displayEmail })
        .returning();
      const [space] = await tx
        .insert(spaces)
        .values({ kind: 'personal', ownerUserId: user.id })
        .returning();
      await tx.insert(memberships).values({
        spaceId: space.id,
        userId: user.id,
        role: 'owner',
      });
      await tx.insert(identityCredentials).values({
        userId: user.id,
        provider: 'email',
        identifier: emailNormalized,
        identifierDisplay: displayEmail,
        verifiedAt: new Date(),
      });
      return { userId: user.id, spaceId: space.id, isNewUser: true as const };
    });
  }

  async markEmailVerified(credentialId: string) {
    const db = getDb();
    await db
      .update(identityCredentials)
      .set({ verifiedAt: new Date(), updatedAt: new Date() })
      .where(eq(identityCredentials.id, credentialId));
  }

  async issueSession(
    userId: string,
    kind: 'guest' | 'registered',
    meta?: { userAgent?: string; clientLabel?: string },
  ): Promise<SessionBundle> {
    const db = getDb();
    const accessToken = randomToken(24);
    const refreshToken = randomToken(32);
    const accessExp = new Date(
      Date.now() +
        (kind === 'guest' ? AuthPolicy.guestAccessTtlMs : AuthPolicy.accessTtlMs),
    );
    const refreshExp = new Date(Date.now() + AuthPolicy.refreshTtlMs);
    const space = await db
      .select()
      .from(spaces)
      .where(eq(spaces.ownerUserId, userId))
      .limit(1);
    if (!space[0]) throw new Error('space_missing');

    const [session] = await db
      .insert(sessions)
      .values({
        userId,
        tokenHash: hashToken(accessToken),
        kind: 'access',
        expiresAt: accessExp,
        userAgent: meta?.userAgent?.slice(0, 400) || null,
        clientLabel: meta?.clientLabel?.slice(0, 80) || null,
        lastSeenAt: new Date(),
      })
      .returning();
    await db.insert(refreshTokens).values({
      sessionId: session.id,
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshExp,
    });
    return {
      userId,
      spaceId: space[0].id,
      kind,
      accessToken,
      refreshToken,
      accessExpiresAt: accessExp.toISOString(),
      refreshExpiresAt: refreshExp.toISOString(),
      sessionId: session.id,
    };
  }

  async touchSession(sessionId: string) {
    const db = getDb();
    await db
      .update(sessions)
      .set({ lastSeenAt: new Date() })
      .where(eq(sessions.id, sessionId));
  }

  async getProfile(userId: string) {
    const db = getDb();
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return null;
    const creds = await db
      .select()
      .from(identityCredentials)
      .where(eq(identityCredentials.userId, userId));
    const [space] = await db
      .select()
      .from(spaces)
      .where(eq(spaces.ownerUserId, userId))
      .limit(1);
    return { user, credentials: creds, spaceId: space?.id ?? null };
  }

  async updateProfile(
    userId: string,
    patch: { displayName?: string; avatarEmoji?: string },
  ) {
    const db = getDb();
    const set: Record<string, unknown> = { updatedAt: new Date() };
    if (patch.displayName !== undefined) {
      set.displayName = patch.displayName.slice(0, 64);
    }
    if (patch.avatarEmoji !== undefined) {
      set.avatarEmoji = patch.avatarEmoji.slice(0, 16);
    }
    const [row] = await db
      .update(users)
      .set(set)
      .where(eq(users.id, userId))
      .returning();
    return row;
  }

  async listSessions(userId: string) {
    const db = getDb();
    return db
      .select({
        id: sessions.id,
        createdAt: sessions.createdAt,
        expiresAt: sessions.expiresAt,
        revokedAt: sessions.revokedAt,
        userAgent: sessions.userAgent,
        clientLabel: sessions.clientLabel,
        lastSeenAt: sessions.lastSeenAt,
      })
      .from(sessions)
      .where(eq(sessions.userId, userId))
      .orderBy(desc(sessions.createdAt));
  }

  async revokeSessionById(userId: string, sessionId: string): Promise<boolean> {
    const db = getDb();
    const updated = await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(sessions.id, sessionId),
          eq(sessions.userId, userId),
          isNull(sessions.revokedAt),
        ),
      )
      .returning({ id: sessions.id });
    if (!updated[0]) return false;
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(eq(refreshTokens.sessionId, sessionId), isNull(refreshTokens.revokedAt)),
      );
    return true;
  }

  async revokeOtherSessions(userId: string, keepSessionId: string): Promise<number> {
    const db = getDb();
    const rows = await db
      .select({ id: sessions.id })
      .from(sessions)
      .where(
        and(
          eq(sessions.userId, userId),
          isNull(sessions.revokedAt),
          ne(sessions.id, keepSessionId),
        ),
      );
    let n = 0;
    for (const r of rows) {
      if (await this.revokeSessionById(userId, r.id)) n += 1;
    }
    return n;
  }

  async listAudit(userId: string, limit = 30) {
    const db = getDb();
    return db
      .select({
        id: authAudit.id,
        eventType: authAudit.eventType,
        detail: authAudit.detail,
        createdAt: authAudit.createdAt,
        clientIp: authAudit.clientIp,
      })
      .from(authAudit)
      .where(eq(authAudit.userId, userId))
      .orderBy(desc(authAudit.createdAt))
      .limit(limit);
  }

  async findMigrationByIdempotency(key: string) {
    const db = getDb();
    const [row] = await db
      .select()
      .from(migrationJobs)
      .where(eq(migrationJobs.idempotencyKey, key))
      .limit(1);
    return row ?? null;
  }

  async getMigration(id: string) {
    const db = getDb();
    const [row] = await db
      .select()
      .from(migrationJobs)
      .where(eq(migrationJobs.id, id))
      .limit(1);
    return row ?? null;
  }

  async insertMigration(input: {
    sourceUserId: string;
    sourceSpaceId: string;
    targetUserId: string;
    targetSpaceId: string;
    status: string;
    categoriesJson: string;
    conflictPolicyJson: string;
    previewJson?: string;
    idempotencyKey: string;
    sourceDisposition?: string;
  }) {
    const db = getDb();
    const [row] = await db
      .insert(migrationJobs)
      .values({
        sourceUserId: input.sourceUserId,
        sourceSpaceId: input.sourceSpaceId,
        targetUserId: input.targetUserId,
        targetSpaceId: input.targetSpaceId,
        status: input.status,
        categoriesJson: input.categoriesJson,
        conflictPolicyJson: input.conflictPolicyJson,
        previewJson: input.previewJson,
        idempotencyKey: input.idempotencyKey,
        sourceDisposition: input.sourceDisposition || 'retain',
      })
      .returning();
    return row;
  }

  async updateMigration(
    id: string,
    patch: Partial<{
      status: string;
      categoriesJson: string;
      conflictPolicyJson: string;
      previewJson: string;
      resultJson: string;
      errorCode: string;
      sourceDisposition: string;
      completedAt: Date | null;
    }>,
  ) {
    const db = getDb();
    const [row] = await db
      .update(migrationJobs)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(migrationJobs.id, id))
      .returning();
    return row;
  }

  async assertOwnsSpace(userId: string, spaceId: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(memberships)
      .where(
        and(
          eq(memberships.userId, userId),
          eq(memberships.spaceId, spaceId),
          eq(memberships.role, 'owner'),
        ),
      )
      .limit(1);
    return !!rows[0];
  }

  async getSpace(spaceId: string) {
    const db = getDb();
    const [row] = await db
      .select()
      .from(spaces)
      .where(eq(spaces.id, spaceId))
      .limit(1);
    return row ?? null;
  }

  async rotateRefresh(refreshToken: string): Promise<SessionBundle | null> {
    const db = getDb();
    const tokenHash = hashToken(refreshToken);
    const rows = await db
      .select({
        id: refreshTokens.id,
        sessionId: refreshTokens.sessionId,
        userId: refreshTokens.userId,
        expiresAt: refreshTokens.expiresAt,
        revokedAt: refreshTokens.revokedAt,
        kind: users.kind,
      })
      .from(refreshTokens)
      .innerJoin(users, eq(users.id, refreshTokens.userId))
      .where(eq(refreshTokens.tokenHash, tokenHash))
      .limit(1);
    const row = rows[0];
    if (!row || row.revokedAt || row.expiresAt.getTime() < Date.now()) return null;

    // Reuse path: revoke old refresh + access, issue new pair
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.id, row.id));
    await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.id, row.sessionId));

    const bundle = await this.issueSession(
      row.userId,
      row.kind as 'guest' | 'registered',
    );
    await db
      .update(refreshTokens)
      .set({ replacedBy: null })
      .where(eq(refreshTokens.id, row.id));
    return bundle;
  }

  async audit(input: {
    eventType: string;
    userId?: string;
    emailNormalized?: string;
    clientIp?: string;
    userAgent?: string;
    detail?: string;
  }) {
    const db = getDb();
    await db.insert(authAudit).values({
      eventType: input.eventType,
      userId: input.userId,
      emailNormalized: input.emailNormalized,
      clientIp: input.clientIp,
      userAgent: input.userAgent,
      detail: input.detail,
    });
  }
}
