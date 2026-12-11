import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { wipeSpaceData } from '../privacy/space-wipe';
import {
  DEFAULT_SELECTED,
  DEFAULT_UNSELECTED,
  executeSpaceCopy,
  MIGRATABLE_CATEGORIES,
  previewConflicts,
  scanSpace,
  type ConflictPolicy,
  type MigrateCategory,
} from '../privacy/space-migrate';
import { isDatabaseConfigured } from '../db/client';
import { IdentityDbRepository } from './repository/identity.db.repository';
import { AuthPolicy } from './policy/auth.policy';
import { PasswordAccountStore } from './password/password.store';

function extractBearer(authorization?: string) {
  if (!authorization) return '';
  const m = authorization.match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() || '';
}

@Injectable()
export class IdentityCenterService {
  private readonly dbRepo = new IdentityDbRepository();
  private readonly passwordStore = new PasswordAccountStore();

  private requireDb() {
    if (!isDatabaseConfigured()) {
      throw new BadRequestException({ code: 'DATABASE_REQUIRED' });
    }
  }

  private async requireSession(authorization?: string) {
    const token = extractBearer(authorization);
    // Password accounts live in the local file store (Postgres may be down).
    const passwordSession = this.passwordStore.resolveAccessToken(token);
    if (passwordSession) {
      return { ...passwordSession, accessToken: token, source: 'password' as const };
    }
    this.requireDb();
    const session = await this.dbRepo.resolveAccessToken(token);
    if (!session) throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
    await this.dbRepo.touchSession(session.sessionId);
    return { ...session, accessToken: token, source: 'db' as const };
  }

  private assertMigrationSupported(session: { source: string }) {
    if (session.source === 'password') {
      throw new BadRequestException({
        code: 'MIGRATION_UNAVAILABLE',
        message:
          '账号密码空间的访客数据迁移尚未接入；访客空间未自动合并，也不会被删除。',
      });
    }
  }

  async profile(authorization?: string) {
    const session = await this.requireSession(authorization);
    if (session.source === 'password') {
      const profile = this.passwordStore.profile(session.userId);
      if (!profile) throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
      return {
        ...profile,
        features: {
          cloudSync: { available: false, reason: 'not_implemented' },
          backup: { available: false, reason: 'not_implemented' },
          biometricUnlock: {
            available: AuthPolicy.providersEnabled.biometricUnlock,
            scope: 'local_device_only',
            note: 'Never counts as server authentication',
          },
          paymentsEnabled: false,
          publicLaunchHint: 'NO_GO_PUBLIC',
        },
        currentSessionId: session.sessionId,
      };
    }
    const profile = await this.dbRepo.getProfile(session.userId);
    if (!profile) throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
    const emailCred = profile.credentials.find((c) => c.provider === 'email');
    return {
      userId: profile.user.id,
      spaceId: profile.spaceId,
      kind: profile.user.kind,
      status: profile.user.status,
      displayName: profile.user.displayName,
      avatarEmoji: profile.user.avatarEmoji,
      createdAt: profile.user.createdAt.toISOString(),
      email: emailCred
        ? {
            address: emailCred.identifierDisplay || emailCred.identifier,
            verified: !!emailCred.verifiedAt,
            verifiedAt: emailCred.verifiedAt?.toISOString() ?? null,
          }
        : null,
      authMethods: profile.credentials.map((c) => c.provider),
      features: {
        cloudSync: { available: false, reason: 'not_implemented' },
        backup: { available: false, reason: 'not_implemented' },
        biometricUnlock: {
          available: AuthPolicy.providersEnabled.biometricUnlock,
          scope: 'local_device_only',
          note: 'Never counts as server authentication',
        },
        paymentsEnabled: false,
        publicLaunchHint: 'NO_GO_PUBLIC',
      },
      currentSessionId: session.sessionId,
    };
  }

  async updateProfile(
    authorization: string | undefined,
    body: { displayName?: string; avatarEmoji?: string },
  ) {
    const session = await this.requireSession(authorization);
    if (body.displayName !== undefined && body.displayName.length > 64) {
      throw new BadRequestException({ code: 'DISPLAY_NAME_TOO_LONG' });
    }
    if (session.source === 'password') {
      this.passwordStore.updateProfile(session.userId, body);
      return this.profile(authorization);
    }
    await this.dbRepo.updateProfile(session.userId, {
      displayName: body.displayName,
      avatarEmoji: body.avatarEmoji,
    });
    await this.dbRepo.audit({
      eventType: 'profile_updated',
      userId: session.userId,
    });
    return this.profile(authorization);
  }

  async listSessions(authorization?: string) {
    const session = await this.requireSession(authorization);
    if (session.source === 'password') {
      const now = Date.now();
      return {
        currentSessionId: session.sessionId,
        accessTokenTtlHintSec: Math.floor(AuthPolicy.accessTtlMs / 1000),
        revokePropagation: 'immediate_on_next_request',
        items: this.passwordStore.listSessions(session.userId).map((r) => ({
          id: r.id,
          isCurrent: r.id === session.sessionId,
          active: !r.revokedAt && Date.parse(r.expiresAt) > now,
          createdAt: r.createdAt,
          expiresAt: r.expiresAt,
          revokedAt: r.revokedAt,
          lastSeenAt: r.lastSeenAt,
          clientLabel: r.clientLabel || 'Unknown client',
          userAgentSummary: summarizeUa(r.userAgent),
          note: 'Session ≠ verified physical device identity',
        })),
      };
    }
    const rows = await this.dbRepo.listSessions(session.userId);
    const now = Date.now();
    return {
      currentSessionId: session.sessionId,
      accessTokenTtlHintSec: Math.floor(AuthPolicy.accessTtlMs / 1000),
      revokePropagation: 'immediate_on_next_request',
      items: rows.map((r) => ({
        id: r.id,
        isCurrent: r.id === session.sessionId,
        active: !r.revokedAt && r.expiresAt.getTime() > now,
        createdAt: r.createdAt.toISOString(),
        expiresAt: r.expiresAt.toISOString(),
        revokedAt: r.revokedAt?.toISOString() ?? null,
        lastSeenAt: r.lastSeenAt?.toISOString() ?? null,
        clientLabel: r.clientLabel || 'Unknown client',
        userAgentSummary: summarizeUa(r.userAgent),
        note: 'Session ≠ verified physical device identity',
      })),
    };
  }

  async revokeSession(authorization: string | undefined, sessionId: string) {
    const session = await this.requireSession(authorization);
    if (sessionId === session.sessionId) {
      throw new BadRequestException({
        code: 'USE_LOGOUT',
        message: 'Revoke current session via logout',
      });
    }
    if (session.source === 'password') {
      const ok = this.passwordStore.revokeSessionById(session.userId, sessionId);
      if (!ok) throw new BadRequestException({ code: 'SESSION_NOT_FOUND' });
      return { ok: true, revokedSessionId: sessionId };
    }
    const ok = await this.dbRepo.revokeSessionById(session.userId, sessionId);
    if (!ok) throw new BadRequestException({ code: 'SESSION_NOT_FOUND' });
    await this.dbRepo.audit({
      eventType: 'session_revoked',
      userId: session.userId,
      detail: `session=${sessionId}`,
    });
    return { ok: true, revokedSessionId: sessionId };
  }

  async revokeOtherSessions(authorization?: string) {
    const session = await this.requireSession(authorization);
    if (session.source === 'password') {
      const n = this.passwordStore.revokeOtherSessions(
        session.userId,
        session.sessionId,
      );
      return { ok: true, revokedCount: n, keptSessionId: session.sessionId };
    }
    const n = await this.dbRepo.revokeOtherSessions(
      session.userId,
      session.sessionId,
    );
    await this.dbRepo.audit({
      eventType: 'sessions_revoked_others',
      userId: session.userId,
      detail: `count=${n}`,
    });
    return { ok: true, revokedCount: n, keptSessionId: session.sessionId };
  }

  async securityEvents(authorization?: string) {
    const session = await this.requireSession(authorization);
    if (session.source === 'password') {
      return {
        items: this.passwordStore.listAudit(session.userId, 40).map((e) => ({
          id: e.createdAt,
          eventType: e.eventType,
          detail: e.detail,
          createdAt: e.createdAt,
          clientIp: e.clientIp,
        })),
      };
    }
    const items = await this.dbRepo.listAudit(session.userId, 40);
    return {
      items: items.map((e) => ({
        id: e.id,
        eventType: e.eventType,
        detail: e.detail,
        createdAt: e.createdAt.toISOString(),
        clientIp: e.clientIp,
      })),
    };
  }

  async migrationCatalog() {
    return {
      categories: MIGRATABLE_CATEGORIES.map((c) => ({
        id: c,
        defaultSelected: DEFAULT_SELECTED.includes(c),
        defaultUnselected: DEFAULT_UNSELECTED.includes(c),
        sensitive: c === 'sensitive' || c === 'memory',
      })),
      nonMigratable: [
        'chat_in_memory_sessions',
        'auth_credentials',
        'refresh_tokens',
        'device_keystore',
      ],
      conflictPolicies: [
        'keep_both',
        'skip',
        'keep_target',
        'replace_target',
      ] as ConflictPolicy[],
      sourceDispositions: ['retain', 'wipe_after_success'],
    };
  }

  async migrationPreview(
    authorization: string | undefined,
    body: {
      sourceSpaceId?: string;
      categories?: string[];
      idempotencyKey?: string;
      /** Active guest access token proving control of sourceSpaceId (I04). */
      sourceGuestAccessToken?: string;
    },
  ) {
    const session = await this.requireSession(authorization);
    this.assertMigrationSupported(session);
    if (session.kind !== 'registered') {
      throw new ForbiddenException({
        code: 'REGISTERED_REQUIRED',
        message: 'Migration target must be a registered account session',
      });
    }
    const sourceSpaceId = (body.sourceSpaceId || '').trim();
    if (!sourceSpaceId) {
      throw new BadRequestException({ code: 'SOURCE_SPACE_REQUIRED' });
    }
    // Source must be owned by a guest user that this caller explicitly names —
    // and the caller must prove control via a still-valid guest access token (I04).
    if (sourceSpaceId === session.spaceId) {
      throw new BadRequestException({ code: 'SOURCE_EQUALS_TARGET' });
    }
    const ownsTarget = await this.dbRepo.assertOwnsSpace(
      session.userId,
      session.spaceId,
    );
    if (!ownsTarget) throw new ForbiddenException({ code: 'FORBIDDEN' });

    const sourceSpace = await this.dbRepo.getSpace(sourceSpaceId);
    if (!sourceSpace) {
      throw new BadRequestException({ code: 'SOURCE_SPACE_NOT_FOUND' });
    }
    if (sourceSpace.ownerUserId === session.userId) {
      throw new BadRequestException({
        code: 'SOURCE_ALREADY_OWNED',
        message: 'Source space already belongs to this account',
      });
    }

    const proof = (body.sourceGuestAccessToken || '').trim();
    if (!proof) {
      throw new ForbiddenException({
        code: 'SOURCE_PROOF_REQUIRED',
        message: 'Guest access token required to prove source space ownership',
      });
    }
    const guestSession = await this.dbRepo.resolveAccessToken(proof);
    if (
      !guestSession ||
      guestSession.kind !== 'guest' ||
      guestSession.spaceId !== sourceSpaceId ||
      guestSession.userId !== sourceSpace.ownerUserId
    ) {
      throw new ForbiddenException({
        code: 'SOURCE_OWNERSHIP_DENIED',
        message: 'Source guest token does not control the named space',
      });
    }

    const categories = normalizeCategories(body.categories);
    const sourceScan = scanSpace(sourceSpaceId);
    const targetScan = scanSpace(session.spaceId);
    const conflicts = previewConflicts(
      sourceSpaceId,
      session.spaceId,
      categories,
    );
    const idempotencyKey =
      body.idempotencyKey?.trim() ||
      `mig:${session.userId}:${sourceSpaceId}:${categories.sort().join(',')}`;

    const existing = await this.dbRepo.findMigrationByIdempotency(idempotencyKey);
    if (existing && existing.status === 'completed') {
      return {
        jobId: existing.id,
        status: existing.status,
        idempotentReplay: true,
        preview: existing.previewJson
          ? JSON.parse(existing.previewJson)
          : null,
      };
    }

    const preview = {
      sourceSpaceId,
      sourceOwnerUserId: sourceSpace.ownerUserId,
      targetSpaceId: session.spaceId,
      targetUserId: session.userId,
      categories,
      sourceScan,
      targetScan,
      conflictHints: conflicts,
      defaults: { selected: DEFAULT_SELECTED, unselected: DEFAULT_UNSELECTED },
    };

    let job = existing;
    if (!job) {
      job = await this.dbRepo.insertMigration({
        sourceUserId: sourceSpace.ownerUserId,
        sourceSpaceId,
        targetUserId: session.userId,
        targetSpaceId: session.spaceId,
        status: 'previewed',
        categoriesJson: JSON.stringify(categories),
        conflictPolicyJson: JSON.stringify({ default: 'keep_both' }),
        previewJson: JSON.stringify(preview),
        idempotencyKey,
        sourceDisposition: 'retain',
      });
    } else {
      job = await this.dbRepo.updateMigration(job.id, {
        status: 'previewed',
        categoriesJson: JSON.stringify(categories),
        previewJson: JSON.stringify(preview),
      });
    }

    await this.dbRepo.audit({
      eventType: 'migration_preview',
      userId: session.userId,
      detail: `job=${job!.id}`,
    });

    return { jobId: job!.id, status: job!.status, preview };
  }

  async migrationExecute(
    authorization: string | undefined,
    body: {
      jobId?: string;
      categories?: string[];
      conflictPolicy?: ConflictPolicy;
      sourceDisposition?: 'retain' | 'wipe_after_success';
      confirmPhrase?: string;
    },
  ) {
    const session = await this.requireSession(authorization);
    this.assertMigrationSupported(session);
    if (session.kind !== 'registered') {
      throw new ForbiddenException({ code: 'REGISTERED_REQUIRED' });
    }
    const jobId = (body.jobId || '').trim();
    const job = await this.dbRepo.getMigration(jobId);
    if (!job || job.targetUserId !== session.userId) {
      throw new ForbiddenException({ code: 'MIGRATION_FORBIDDEN' });
    }
    if (job.status === 'completed') {
      return {
        jobId: job.id,
        status: 'completed',
        idempotentReplay: true,
        result: job.resultJson ? JSON.parse(job.resultJson) : null,
      };
    }
    if (job.status === 'executing') {
      throw new BadRequestException({ code: 'MIGRATION_IN_PROGRESS' });
    }

    const categories = normalizeCategories(
      body.categories || JSON.parse(job.categoriesJson),
    );
    const conflictPolicy: ConflictPolicy =
      body.conflictPolicy ||
      (JSON.parse(job.conflictPolicyJson).default as ConflictPolicy) ||
      'keep_both';
    const disposition = body.sourceDisposition || job.sourceDisposition || 'retain';
    if (disposition === 'wipe_after_success') {
      if (body.confirmPhrase !== 'WIPE_SOURCE_AFTER_MIGRATION') {
        throw new BadRequestException({
          code: 'CONFIRM_REQUIRED',
          expect: 'WIPE_SOURCE_AFTER_MIGRATION',
        });
      }
    }

    await this.dbRepo.updateMigration(job.id, {
      status: 'executing',
      categoriesJson: JSON.stringify(categories),
      conflictPolicyJson: JSON.stringify({ default: conflictPolicy }),
      sourceDisposition: disposition,
    });

    try {
      const copy = executeSpaceCopy({
        sourceSpaceId: job.sourceSpaceId,
        targetSpaceId: job.targetSpaceId,
        categories,
        conflictPolicy,
      });
      let wipe: ReturnType<typeof wipeSpaceData> | null = null;
      if (disposition === 'wipe_after_success') {
        wipe = wipeSpaceData(job.sourceSpaceId);
      }
      const result = {
        ok: true as const,
        copy,
        sourceDisposition: disposition,
        wipe,
        completedAt: new Date().toISOString(),
      };
      await this.dbRepo.updateMigration(job.id, {
        status: 'completed',
        resultJson: JSON.stringify(result),
        completedAt: new Date(),
      });
      await this.dbRepo.audit({
        eventType: 'migration_completed',
        userId: session.userId,
        detail: `job=${job.id}`,
      });
      return { jobId: job.id, status: 'completed', result };
    } catch (e) {
      const code = e instanceof Error ? e.message : 'MIGRATION_FAILED';
      await this.dbRepo.updateMigration(job.id, {
        status: 'failed',
        errorCode: code,
      });
      await this.dbRepo.audit({
        eventType: 'migration_failed',
        userId: session.userId,
        detail: `job=${job.id};${code}`,
      });
      throw new BadRequestException({ code: 'MIGRATION_FAILED', detail: code });
    }
  }

  async migrationStatus(authorization: string | undefined, jobId: string) {
    const session = await this.requireSession(authorization);
    this.assertMigrationSupported(session);
    const job = await this.dbRepo.getMigration(jobId);
    if (!job || job.targetUserId !== session.userId) {
      throw new ForbiddenException({ code: 'MIGRATION_FORBIDDEN' });
    }
    return {
      jobId: job.id,
      status: job.status,
      sourceSpaceId: job.sourceSpaceId,
      targetSpaceId: job.targetSpaceId,
      categories: JSON.parse(job.categoriesJson),
      conflictPolicy: JSON.parse(job.conflictPolicyJson),
      sourceDisposition: job.sourceDisposition,
      errorCode: job.errorCode,
      preview: job.previewJson ? JSON.parse(job.previewJson) : null,
      result: job.resultJson ? JSON.parse(job.resultJson) : null,
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
      completedAt: job.completedAt?.toISOString() ?? null,
    };
  }

  /** Guest space scan without requiring registered — for upgrade wizard step 2. */
  async scanGuestSpace(authorization: string | undefined, spaceId?: string) {
    const session = await this.requireSession(authorization);
    const sid = (spaceId || session.spaceId).trim();
    // Guests may only scan their own space.
    if (session.kind === 'guest' && sid !== session.spaceId) {
      throw new ForbiddenException({ code: 'FORBIDDEN' });
    }
    // Registered may only scan own space here; foreign guest scan requires migration preview + proof.
    if (session.kind === 'registered' && sid !== session.spaceId) {
      throw new ForbiddenException({
        code: 'SOURCE_PROOF_REQUIRED',
        message: 'Use migration/preview with sourceGuestAccessToken to inspect foreign guest data',
      });
    }
    if (session.kind === 'registered' && sid === session.spaceId) {
      return {
        spaceId: sid,
        kind: 'registered',
        scan: scanSpace(sid),
        catalog: await this.migrationCatalog(),
      };
    }
    return {
      spaceId: sid,
      kind: session.kind,
      scan: scanSpace(sid),
      catalog: await this.migrationCatalog(),
      localNote:
        'Android local-only data is not included until synced to this space',
    };
  }
}

function normalizeCategories(input?: string[]): MigrateCategory[] {
  const allowed = new Set(MIGRATABLE_CATEGORIES);
  const list = (input || DEFAULT_SELECTED).filter((c): c is MigrateCategory =>
    allowed.has(c as MigrateCategory),
  );
  return list.length ? [...new Set(list)] : [...DEFAULT_SELECTED];
}

function summarizeUa(ua: string | null | undefined) {
  if (!ua) return 'unspecified';
  const s = ua.slice(0, 120);
  if (/Android/i.test(s)) return 'Android client';
  if (/iPhone|iPad/i.test(s)) return 'Apple mobile client';
  if (/Windows|Macintosh|Linux/i.test(s)) return 'Desktop browser/client';
  return 'Client';
}
