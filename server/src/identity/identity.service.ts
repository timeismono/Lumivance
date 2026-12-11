import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { getDb, isDatabaseConfigured } from '../db/client';
import { otpChallenges } from '../db/schema';
import {
  canAccessSpace as memoryCanAccess,
  createGuestIdentity,
  resolveSession as memoryResolve,
  revokeSession as memoryRevoke,
} from './identity.memory';
import { createEmailProvider } from './email/email.factory';
import {
  isValidEmail,
  normalizeEmail,
  type EmailProvider,
} from './email/email.provider';
import { generateOtpCode, hashOtpCode, safeEqualHex } from './crypto/tokens';
import { AuthPolicy } from './policy/auth.policy';
import { IdentityDbRepository } from './repository/identity.db.repository';
import {
  PasswordAccountStore,
  PasswordStoreError,
} from './password/password.store';

export type ClientMeta = { ip?: string; userAgent?: string };

@Injectable()
export class IdentityService {
  private readonly dbRepo = new IdentityDbRepository();
  private readonly email: EmailProvider = createEmailProvider();
  // Account+password identities live in a local file store so register/
  // login keep working while Postgres is down (see password.store.ts).
  private readonly passwordStore = new PasswordAccountStore();
  private readonly passwordIpHits = new Map<string, number[]>();

  private throttlePasswordIp(kind: 'register' | 'login', ip?: string) {
    if (!ip) return;
    const limit =
      kind === 'register'
        ? AuthPolicy.passwordRegisterMaxPerIpHour
        : AuthPolicy.passwordLoginMaxPerIpHour;
    const key = `${kind}:${ip}`;
    const now = Date.now();
    const hits = (this.passwordIpHits.get(key) || []).filter(
      (t) => now - t < 60 * 60 * 1000,
    );
    if (hits.length >= limit) {
      throw new HttpException(
        { code: 'RATE_LIMITED', message: '操作过于频繁，请稍后再试', retryAfterSec: 300 },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    hits.push(now);
    this.passwordIpHits.set(key, hits);
  }

  private passwordBundleResponse(bundle: ReturnType<PasswordAccountStore['login']>) {
    return {
      ok: true,
      isNewUser: bundle.isNewUser,
      userId: bundle.userId,
      spaceId: bundle.spaceId,
      kind: 'registered' as const,
      account: bundle.account,
      accessToken: bundle.accessToken,
      refreshToken: bundle.refreshToken,
      expiresAt: bundle.accessExpiresAt,
      refreshExpiresAt: bundle.refreshExpiresAt,
      sessionToken: bundle.accessToken,
      sessionId: bundle.sessionId,
      durable: true,
      guestMigration: 'deferred_i03',
    };
  }

  private mapPasswordError(e: unknown): never {
    if (e instanceof PasswordStoreError) {
      const status =
        e.code === 'INVALID_CREDENTIALS'
          ? HttpStatus.UNAUTHORIZED
          : e.code === 'ACCOUNT_LOCKED'
            ? HttpStatus.TOO_MANY_REQUESTS
            : e.code === 'ACCOUNT_TAKEN'
              ? HttpStatus.CONFLICT
              : HttpStatus.BAD_REQUEST;
      throw new HttpException(
        { code: e.code, message: e.message, retryAfterSec: e.retryAfterSec },
        status,
      );
    }
    throw e;
  }

  async registerWithPassword(
    input: { account: string; password: string; consentAccepted?: boolean },
    meta: ClientMeta = {},
  ) {
    if (!AuthPolicy.providersEnabled.password) {
      throw new BadRequestException({ code: 'PROVIDER_DISABLED' });
    }
    if (input.consentAccepted !== true) {
      throw new BadRequestException({
        code: 'CONSENT_REQUIRED',
        message: '注册需先同意用户协议',
      });
    }
    this.throttlePasswordIp('register', meta.ip);
    try {
      const bundle = this.passwordStore.register(
        { account: input.account || '', password: input.password || '' },
        { ip: meta.ip, userAgent: meta.userAgent },
      );
      return this.passwordBundleResponse(bundle);
    } catch (e) {
      this.mapPasswordError(e);
    }
  }

  async loginWithPassword(
    input: { account: string; password: string },
    meta: ClientMeta = {},
  ) {
    if (!AuthPolicy.providersEnabled.password) {
      throw new BadRequestException({ code: 'PROVIDER_DISABLED' });
    }
    this.throttlePasswordIp('login', meta.ip);
    try {
      const bundle = this.passwordStore.login(
        { account: input.account || '', password: input.password || '' },
        { ip: meta.ip, userAgent: meta.userAgent },
      );
      return this.passwordBundleResponse(bundle);
    } catch (e) {
      this.mapPasswordError(e);
    }
  }

  private requireDb() {
    if (!isDatabaseConfigured()) {
      throw new ServiceUnavailableException({
        code: 'DATABASE_REQUIRED',
        message: 'Durable identity requires DATABASE_URL (Postgres).',
      });
    }
  }

  async createGuest(meta: ClientMeta = {}) {
    if (isDatabaseConfigured()) {
      const bundle = await this.dbRepo.createGuest({
        userAgent: meta.userAgent,
        clientLabel: 'Android',
      });
      await this.dbRepo.audit({
        eventType: 'guest_created',
        userId: bundle.userId,
        clientIp: meta.ip,
        userAgent: meta.userAgent,
      });
      return {
        userId: bundle.userId,
        spaceId: bundle.spaceId,
        kind: 'guest' as const,
        sessionToken: bundle.accessToken,
        accessToken: bundle.accessToken,
        refreshToken: bundle.refreshToken,
        expiresAt: bundle.accessExpiresAt,
        refreshExpiresAt: bundle.refreshExpiresAt,
        sessionId: bundle.sessionId,
        durable: true,
      };
    }
    const g = createGuestIdentity();
    return { ...g, durable: false, accessToken: g.sessionToken };
  }

  async me(authorization?: string) {
    const token = extractBearer(authorization);
    const passwordSession = this.passwordStore.resolveAccessToken(token);
    if (passwordSession) {
      return {
        userId: passwordSession.userId,
        spaceId: passwordSession.spaceId,
        kind: 'registered' as const,
        account: passwordSession.account,
        durable: true,
      };
    }
    if (isDatabaseConfigured()) {
      const session = await this.dbRepo.resolveAccessToken(token);
      if (!session) throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
      return {
        userId: session.userId,
        spaceId: session.spaceId,
        kind: session.kind,
        durable: true,
      };
    }
    const session = memoryResolve(token);
    if (!session || !session.spaceId) {
      throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
    }
    return {
      userId: session.userId,
      spaceId: session.spaceId,
      kind: 'guest' as const,
      durable: false,
    };
  }

  async logout(authorization?: string) {
    const token = extractBearer(authorization);
    if (this.passwordStore.revokeAccessToken(token)) {
      return { ok: true };
    }
    if (isDatabaseConfigured()) {
      const ok = await this.dbRepo.revokeAccessToken(token);
      if (!ok) throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
      await this.dbRepo.audit({ eventType: 'logout' });
      return { ok: true };
    }
    const ok = memoryRevoke(token);
    if (!ok) throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
    return { ok: true };
  }

  async assertSpaceAccess(authorization: string | undefined, spaceId: string) {
    const token = extractBearer(authorization);
    const passwordSession = this.passwordStore.resolveAccessToken(token);
    if (passwordSession) {
      if (!this.passwordStore.canAccessSpace(passwordSession.userId, spaceId)) {
        throw new ForbiddenException({ code: 'FORBIDDEN' });
      }
      return passwordSession;
    }
    if (isDatabaseConfigured()) {
      const session = await this.dbRepo.resolveAccessToken(token);
      if (!session) throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
      const ok = await this.dbRepo.canAccessSpace(session.userId, spaceId);
      if (!ok) throw new ForbiddenException({ code: 'FORBIDDEN' });
      return session;
    }
    const session = memoryResolve(token);
    if (!session) throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
    if (!memoryCanAccess(session.userId, spaceId)) {
      throw new ForbiddenException({ code: 'FORBIDDEN' });
    }
    return session;
  }

  capabilities() {
    return {
      ...AuthPolicy.providersEnabled,
      emailProvider: this.email.name,
      durableDatabase: isDatabaseConfigured(),
      passwordStore: 'local-file',
      publicLaunchHint: 'NO_GO_PUBLIC',
      paymentsEnabled: false as const,
      identityCenter: true,
      sessionManagement: true,
      guestMigration: true,
      cloudSync: false,
      backup: false,
      biometricUnlockLocal: true,
      publicEmailDelivery: false,
    };
  }

  async requestEmailOtp(
    input: { email: string; purpose?: string },
    meta: ClientMeta = {},
  ) {
    this.requireDb();
    if (!AuthPolicy.providersEnabled.emailOtp) {
      throw new BadRequestException({ code: 'PROVIDER_DISABLED' });
    }
    const purpose = input.purpose === 'recovery' ? 'recovery' : 'login';
    if (!isValidEmail(input.email)) {
      throw new BadRequestException({ code: 'EMAIL_INVALID' });
    }
    const emailNormalized = normalizeEmail(input.email);
    const display = input.email.trim();

    const windowStart = new Date(Date.now() - AuthPolicy.otpEmailWindowMs);
    const emailCount = await this.dbRepo.countRecentOtpByEmail(
      emailNormalized,
      windowStart,
    );
    if (emailCount >= AuthPolicy.otpMaxPerEmailWindow) {
      throw new HttpException(
        { code: 'RATE_LIMITED', retryAfterSec: 60 },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (meta.ip) {
      const ipCount = await this.dbRepo.countRecentOtpByIp(
        meta.ip,
        new Date(Date.now() - 60 * 60 * 1000),
      );
      if (ipCount >= AuthPolicy.otpMaxPerIpHour) {
        throw new HttpException(
          { code: 'RATE_LIMITED', retryAfterSec: 60 },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const latest = await this.dbRepo.latestOpenChallenge(emailNormalized, purpose);
    if (latest && latest.resendAvailableAt.getTime() > Date.now()) {
      const retryAfterSec = Math.ceil(
        (latest.resendAvailableAt.getTime() - Date.now()) / 1000,
      );
      throw new HttpException(
        { code: 'RESEND_COOLDOWN', retryAfterSec },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const expiresAt = new Date(Date.now() + AuthPolicy.otpTtlMs);
    const resendAvailableAt = new Date(Date.now() + AuthPolicy.otpResendCooldownMs);
    const challenge = await this.dbRepo.insertChallenge({
      purpose,
      emailNormalized,
      codeHash: 'pending',
      expiresAt,
      resendAvailableAt,
      maxAttempts: AuthPolicy.otpMaxAttempts,
      clientIp: meta.ip,
      userAgent: meta.userAgent,
    });

    const code = generateOtpCode();
    const codeHash = hashOtpCode(code, challenge.id);
    await getDb()
      .update(otpChallenges)
      .set({ codeHash })
      .where(eq(otpChallenges.id, challenge.id));

    await this.email.send({
      to: display,
      subject: 'Lumivance 验证码',
      text: `您的验证码是 ${code}，${Math.floor(AuthPolicy.otpTtlMs / 60000)} 分钟内有效。如非本人操作请忽略。`,
      html: `<p>您的验证码是 <strong>${code}</strong>。</p><p>${Math.floor(AuthPolicy.otpTtlMs / 60000)} 分钟内有效。如非本人操作请忽略。</p>`,
    });

    await this.dbRepo.audit({
      eventType: 'otp_requested',
      emailNormalized,
      clientIp: meta.ip,
      userAgent: meta.userAgent,
      detail: `purpose=${purpose};provider=${this.email.name}`,
    });

    return {
      ok: true,
      challengeId: challenge.id,
      expiresInSec: Math.floor(AuthPolicy.otpTtlMs / 1000),
      resendAfterSec: Math.floor(AuthPolicy.otpResendCooldownMs / 1000),
      purpose,
    };
  }

  async verifyEmailOtp(
    input: { challengeId: string; code: string; consentAccepted?: boolean },
    meta: ClientMeta = {},
  ) {
    this.requireDb();
    const challengeId = (input.challengeId || '').trim();
    const code = (input.code || '').replace(/\D/g, '');
    if (!challengeId || code.length !== 6) {
      throw new BadRequestException({ code: 'OTP_INVALID' });
    }

    const challenge = await this.dbRepo.getChallenge(challengeId);
    if (!challenge) {
      throw new BadRequestException({ code: 'OTP_INVALID' });
    }
    if (challenge.consumedAt) {
      throw new BadRequestException({ code: 'OTP_CONSUMED' });
    }
    if (challenge.expiresAt.getTime() < Date.now()) {
      await this.dbRepo.audit({
        eventType: 'otp_expired',
        emailNormalized: challenge.emailNormalized,
        clientIp: meta.ip,
      });
      throw new BadRequestException({ code: 'OTP_EXPIRED' });
    }
    if (challenge.attemptCount >= challenge.maxAttempts) {
      throw new HttpException({ code: 'OTP_LOCKED' }, HttpStatus.TOO_MANY_REQUESTS);
    }

    const expected = hashOtpCode(code, challenge.id);
    if (!safeEqualHex(expected, challenge.codeHash)) {
      await this.dbRepo.bumpChallengeAttempt(
        challenge.id,
        challenge.attemptCount + 1,
      );
      await this.dbRepo.audit({
        eventType: 'otp_failed',
        emailNormalized: challenge.emailNormalized,
        clientIp: meta.ip,
        detail: 'bad_code',
      });
      throw new BadRequestException({ code: 'OTP_INVALID' });
    }

    const consumed = await this.dbRepo.consumeChallenge(challenge.id);
    if (!consumed) {
      throw new BadRequestException({ code: 'OTP_CONSUMED' });
    }

    const existing = await this.dbRepo.findEmailCredential(challenge.emailNormalized);
    if (existing) {
      if (!existing.verifiedAt) await this.dbRepo.markEmailVerified(existing.id);
      const issued = await this.dbRepo.issueSession(existing.userId, 'registered', {
        userAgent: meta.userAgent,
        clientLabel: 'Android',
      });
      await this.dbRepo.audit({
        eventType: 'otp_login',
        userId: existing.userId,
        emailNormalized: challenge.emailNormalized,
        clientIp: meta.ip,
        userAgent: meta.userAgent,
      });
      return {
        ok: true,
        isNewUser: false,
        userId: issued.userId,
        spaceId: issued.spaceId,
        kind: 'registered' as const,
        accessToken: issued.accessToken,
        refreshToken: issued.refreshToken,
        expiresAt: issued.accessExpiresAt,
        refreshExpiresAt: issued.refreshExpiresAt,
        sessionToken: issued.accessToken,
        guestMigration: 'deferred_i03',
      };
    }

    if (input.consentAccepted !== true) {
      throw new BadRequestException({ code: 'CONSENT_REQUIRED' });
    }

    const created = await this.dbRepo.createRegisteredFromEmail(
      challenge.emailNormalized,
      challenge.emailNormalized,
    );
    const issued = await this.dbRepo.issueSession(created.userId, 'registered', {
      userAgent: meta.userAgent,
      clientLabel: 'Android',
    });
    await this.dbRepo.audit({
      eventType: 'otp_register',
      userId: created.userId,
      emailNormalized: challenge.emailNormalized,
      clientIp: meta.ip,
      userAgent: meta.userAgent,
    });
    return {
      ok: true,
      isNewUser: true,
      userId: issued.userId,
      spaceId: issued.spaceId,
      kind: 'registered' as const,
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      expiresAt: issued.accessExpiresAt,
      refreshExpiresAt: issued.refreshExpiresAt,
      sessionToken: issued.accessToken,
      guestMigration: 'deferred_i03',
    };
  }

  async refresh(refreshToken: string, meta: ClientMeta = {}) {
    const token = (refreshToken || '').trim();
    if (!token) throw new BadRequestException({ code: 'REFRESH_INVALID' });
    const passwordBundle = this.passwordStore.rotateRefresh(token, {
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    if (passwordBundle) {
      return {
        ok: true,
        accessToken: passwordBundle.accessToken,
        refreshToken: passwordBundle.refreshToken,
        expiresAt: passwordBundle.accessExpiresAt,
        refreshExpiresAt: passwordBundle.refreshExpiresAt,
        sessionToken: passwordBundle.accessToken,
        userId: passwordBundle.userId,
        spaceId: passwordBundle.spaceId,
        kind: passwordBundle.kind,
      };
    }
    this.requireDb();
    const bundle = await this.dbRepo.rotateRefresh(token);
    if (!bundle) throw new UnauthorizedException({ code: 'REFRESH_INVALID' });
    await this.dbRepo.audit({
      eventType: 'token_refresh',
      userId: bundle.userId,
      clientIp: meta.ip,
      userAgent: meta.userAgent,
    });
    return {
      ok: true,
      accessToken: bundle.accessToken,
      refreshToken: bundle.refreshToken,
      expiresAt: bundle.accessExpiresAt,
      refreshExpiresAt: bundle.refreshExpiresAt,
      sessionToken: bundle.accessToken,
      userId: bundle.userId,
      spaceId: bundle.spaceId,
      kind: bundle.kind,
    };
  }
}

function extractBearer(authorization?: string): string {
  if (!authorization || !authorization.startsWith('Bearer ')) {
    throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
  }
  return authorization.slice('Bearer '.length).trim();
}
