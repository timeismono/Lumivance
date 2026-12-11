import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from 'crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'fs';
import { dirname, join } from 'path';

/**
 * Account + password identity, persisted to a local file store.
 *
 * Why a file store instead of Postgres: the owner's server runs locally
 * and Postgres is frequently down (health database.ok=false), which is
 * exactly what broke email-OTP registration. Password accounts must work
 * in that environment, so accounts/sessions/audit live under
 * server/data/identity/ (same convention as chat/personal file stores,
 * covered by the server/data backup rule). Passwords are only ever
 * stored as scrypt hashes with per-account random salts.
 *
 * This file is intentionally self-contained (Node built-ins only) so it
 * can be unit-tested without the Nest/DB stack.
 */

// Keep in sync with AuthPolicy TTLs (policy/auth.policy.ts).
const ACCESS_TTL_MS = 60 * 60 * 1000; // 1h, registered
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30d

export const PASSWORD_POLICY = {
  accountMin: 4,
  accountMax: 32,
  passwordMin: 8,
  passwordMax: 128,
  maxFailedLogins: 5,
  lockMs: 15 * 60 * 1000,
} as const;

const ACCOUNT_RE = /^[A-Za-z0-9_]+$/;

const WEAK_PASSWORDS = new Set([
  'password', 'password1', 'password123', '12345678', '123456789',
  '1234567890', 'qwerty123', 'qwertyuiop', 'abc12345', 'abcd1234',
  '11111111', '00000000', '88888888', '66666666', 'iloveyou',
  'admin123', 'letmein123', 'welcome123', 'monkey123', 'dragon123',
  'football', 'baseball', 'sunshine', 'princess', 'superman',
  'a1234567', 'aa123456', '1q2w3e4r', 'qazwsx123', 'zxcvbnm123',
  'lumivance', 'lumivance1', 'woaini123', '52013140', '123123123',
]);

export class PasswordStoreError extends Error {
  readonly code: string;
  readonly retryAfterSec?: number;
  constructor(code: string, message: string, retryAfterSec?: number) {
    super(message);
    this.name = 'PasswordStoreError';
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

export function normalizeAccount(raw: string): string {
  return (raw || '').trim().toLowerCase();
}

/** Returns an error code, or null when the account name is acceptable. */
export function validateAccount(raw: string): string | null {
  const account = (raw || '').trim();
  if (
    account.length < PASSWORD_POLICY.accountMin ||
    account.length > PASSWORD_POLICY.accountMax ||
    !ACCOUNT_RE.test(account)
  ) {
    return 'ACCOUNT_INVALID';
  }
  return null;
}

/** Returns an error code, or null when the password is acceptable. */
export function validatePassword(password: string, account?: string): string | null {
  const pw = password || '';
  if (pw.length < PASSWORD_POLICY.passwordMin || pw.length > PASSWORD_POLICY.passwordMax) {
    return 'PASSWORD_WEAK';
  }
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'PASSWORD_WEAK';
  const lower = pw.toLowerCase();
  if (WEAK_PASSWORDS.has(lower)) return 'PASSWORD_WEAK';
  if (account && lower === normalizeAccount(account)) return 'PASSWORD_WEAK';
  if (/^(.)\1+$/.test(pw)) return 'PASSWORD_WEAK';
  return null;
}

// scrypt parameters: N=2^14, r=8, p=1 (~16 MiB, tens of ms) — OWASP
// interactive-login baseline; stored in the hash string for future bumps.
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 } as const;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, SCRYPT.keylen, {
    N: SCRYPT.N,
    r: SCRYPT.r,
    p: SCRYPT.p,
  });
  return [
    'scrypt',
    SCRYPT.N,
    SCRYPT.r,
    SCRYPT.p,
    salt.toString('base64'),
    derived.toString('base64'),
  ].join('$');
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [scheme, n, r, p, saltB64, hashB64] = stored.split('$');
    if (scheme !== 'scrypt' || !saltB64 || !hashB64) return false;
    const expected = Buffer.from(hashB64, 'base64');
    const derived = scryptSync(password, Buffer.from(saltB64, 'base64'), expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
    });
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

// Precomputed hash so unknown-account logins cost the same scrypt work
// as real ones (anti-enumeration timing).
const DUMMY_HASH = hashPassword(randomBytes(18).toString('hex'));

function pepper(): string {
  return process.env.IDENTITY_PEPPER || 'lumivance-dev-pepper-change-me';
}

function hashToken(token: string): string {
  return createHash('sha256').update(`${pepper()}:${token}`).digest('hex');
}

export type PasswordSessionBundle = {
  userId: string;
  spaceId: string;
  kind: 'registered';
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: string;
  refreshExpiresAt: string;
  sessionId: string;
  account: string;
  isNewUser: boolean;
};

type AccountRow = {
  userId: string;
  spaceId: string;
  account: string; // normalized, unique
  accountDisplay: string;
  displayName: string;
  avatarEmoji: string | null;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
  failedCount: number;
  lockedUntil: string | null;
};

type SessionRow = {
  sessionId: string;
  userId: string;
  tokenHash: string;
  refreshHash: string;
  expiresAt: string;
  refreshExpiresAt: string;
  revokedAt: string | null;
  createdAt: string;
  lastSeenAt: string;
  clientLabel: string | null;
  userAgent: string | null;
};

type AuditRow = {
  eventType: string;
  userId: string | null;
  account: string | null;
  clientIp: string | null;
  detail: string | null;
  createdAt: string;
};

type StoreData = {
  version: 1;
  accounts: AccountRow[];
  sessions: SessionRow[];
  audit: AuditRow[];
};

export function defaultPasswordStoreFile(): string {
  return (
    process.env.LUMIVANCE_PASSWORD_STORE_FILE ||
    join(process.cwd(), 'data', 'identity', 'password-accounts.json')
  );
}

export class PasswordAccountStore {
  private readonly file: string;
  constructor(file: string = defaultPasswordStoreFile()) {
    this.file = file;
  }

  private load(): StoreData {
    if (!existsSync(this.file)) {
      return { version: 1, accounts: [], sessions: [], audit: [] };
    }
    const parsed = JSON.parse(readFileSync(this.file, 'utf8')) as StoreData;
    return {
      version: 1,
      accounts: parsed.accounts || [],
      sessions: parsed.sessions || [],
      audit: parsed.audit || [],
    };
  }

  private save(data: StoreData) {
    const dir = dirname(this.file);
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const tmp = `${this.file}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`;
    writeFileSync(tmp, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
    renameSync(tmp, this.file);
  }

  private audit(
    data: StoreData,
    eventType: string,
    account: AccountRow | null,
    clientIp?: string,
    detail?: string,
  ) {
    data.audit.push({
      eventType,
      userId: account?.userId ?? null,
      account: account?.account ?? null,
      clientIp: clientIp || null,
      detail: detail || null,
      createdAt: new Date().toISOString(),
    });
    if (data.audit.length > 500) data.audit = data.audit.slice(-500);
  }

  private issueSession(
    data: StoreData,
    account: AccountRow,
    meta?: { userAgent?: string; clientLabel?: string },
  ): PasswordSessionBundle {
    const accessToken = randomBytes(24).toString('hex');
    const refreshToken = randomBytes(32).toString('hex');
    const now = Date.now();
    const session: SessionRow = {
      sessionId: randomUUID(),
      userId: account.userId,
      tokenHash: hashToken(accessToken),
      refreshHash: hashToken(refreshToken),
      expiresAt: new Date(now + ACCESS_TTL_MS).toISOString(),
      refreshExpiresAt: new Date(now + REFRESH_TTL_MS).toISOString(),
      revokedAt: null,
      createdAt: new Date(now).toISOString(),
      lastSeenAt: new Date(now).toISOString(),
      clientLabel: meta?.clientLabel?.slice(0, 80) || 'Android',
      userAgent: meta?.userAgent?.slice(0, 400) || null,
    };
    data.sessions.push(session);
    return {
      userId: account.userId,
      spaceId: account.spaceId,
      kind: 'registered',
      accessToken,
      refreshToken,
      accessExpiresAt: session.expiresAt,
      refreshExpiresAt: session.refreshExpiresAt,
      sessionId: session.sessionId,
      account: account.accountDisplay,
      isNewUser: false,
    };
  }

  register(
    input: { account: string; password: string },
    meta: { ip?: string; userAgent?: string } = {},
  ): PasswordSessionBundle {
    const accountError = validateAccount(input.account);
    if (accountError) {
      throw new PasswordStoreError(
        accountError,
        '账号需为 4-32 位字母、数字或下划线',
      );
    }
    const passwordError = validatePassword(input.password, input.account);
    if (passwordError) {
      throw new PasswordStoreError(
        passwordError,
        '密码至少 8 位，且需同时包含字母和数字',
      );
    }
    const normalized = normalizeAccount(input.account);
    const data = this.load();
    if (data.accounts.some((a) => a.account === normalized)) {
      throw new PasswordStoreError('ACCOUNT_TAKEN', '该账号已被注册');
    }
    const now = new Date().toISOString();
    const account: AccountRow = {
      userId: randomUUID(),
      spaceId: randomUUID(),
      account: normalized,
      accountDisplay: input.account.trim(),
      displayName: input.account.trim(),
      avatarEmoji: null,
      passwordHash: hashPassword(input.password),
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
      failedCount: 0,
      lockedUntil: null,
    };
    data.accounts.push(account);
    const bundle = this.issueSession(data, account, meta);
    this.audit(data, 'password_register', account, meta.ip);
    this.save(data);
    return { ...bundle, isNewUser: true };
  }

  login(
    input: { account: string; password: string },
    meta: { ip?: string; userAgent?: string } = {},
  ): PasswordSessionBundle {
    const normalized = normalizeAccount(input.account);
    const data = this.load();
    const account = data.accounts.find((a) => a.account === normalized) || null;

    if (account?.lockedUntil && Date.parse(account.lockedUntil) > Date.now()) {
      const retryAfterSec = Math.ceil(
        (Date.parse(account.lockedUntil) - Date.now()) / 1000,
      );
      throw new PasswordStoreError(
        'ACCOUNT_LOCKED',
        '尝试次数过多，请稍后再试',
        retryAfterSec,
      );
    }

    // Unknown account: burn the same scrypt work, same error message.
    const ok = verifyPassword(
      input.password || '',
      account ? account.passwordHash : DUMMY_HASH,
    );
    if (!account || !ok) {
      if (account) {
        account.failedCount += 1;
        if (account.failedCount >= PASSWORD_POLICY.maxFailedLogins) {
          account.lockedUntil = new Date(
            Date.now() + PASSWORD_POLICY.lockMs,
          ).toISOString();
          account.failedCount = 0;
          this.audit(data, 'password_login_locked', account, meta.ip);
        } else {
          this.audit(data, 'password_login_failed', account, meta.ip);
        }
        account.updatedAt = new Date().toISOString();
        this.save(data);
      }
      throw new PasswordStoreError('INVALID_CREDENTIALS', '账号或密码不正确');
    }

    account.failedCount = 0;
    account.lockedUntil = null;
    account.lastLoginAt = new Date().toISOString();
    account.updatedAt = account.lastLoginAt;
    const bundle = this.issueSession(data, account, meta);
    this.audit(data, 'password_login', account, meta.ip);
    this.save(data);
    return bundle;
  }

  resolveAccessToken(accessToken: string) {
    if (!accessToken) return null;
    const data = this.load();
    const tokenHash = hashToken(accessToken);
    const session = data.sessions.find((s) => s.tokenHash === tokenHash);
    if (!session || session.revokedAt) return null;
    if (Date.parse(session.expiresAt) < Date.now()) return null;
    const account = data.accounts.find((a) => a.userId === session.userId);
    if (!account) return null;
    return {
      sessionId: session.sessionId,
      userId: account.userId,
      spaceId: account.spaceId,
      kind: 'registered' as const,
      account: account.accountDisplay,
    };
  }

  canAccessSpace(userId: string, spaceId: string): boolean {
    const data = this.load();
    return data.accounts.some(
      (a) => a.userId === userId && a.spaceId === spaceId,
    );
  }

  revokeAccessToken(accessToken: string): boolean {
    const data = this.load();
    const tokenHash = hashToken(accessToken);
    const session = data.sessions.find(
      (s) => s.tokenHash === tokenHash && !s.revokedAt,
    );
    if (!session) return false;
    session.revokedAt = new Date().toISOString();
    const account =
      data.accounts.find((a) => a.userId === session.userId) || null;
    this.audit(data, 'logout', account);
    this.save(data);
    return true;
  }

  rotateRefresh(
    refreshToken: string,
    meta: { ip?: string; userAgent?: string } = {},
  ): PasswordSessionBundle | null {
    if (!refreshToken) return null;
    const data = this.load();
    const refreshHash = hashToken(refreshToken);
    const session = data.sessions.find((s) => s.refreshHash === refreshHash);
    if (!session || session.revokedAt) return null;
    if (Date.parse(session.refreshExpiresAt) < Date.now()) return null;
    const account = data.accounts.find((a) => a.userId === session.userId);
    if (!account) return null;
    session.revokedAt = new Date().toISOString();
    const bundle = this.issueSession(data, account, meta);
    this.audit(data, 'token_refresh', account, meta.ip);
    this.save(data);
    return bundle;
  }

  profile(userId: string) {
    const data = this.load();
    const account = data.accounts.find((a) => a.userId === userId);
    if (!account) return null;
    return {
      userId: account.userId,
      spaceId: account.spaceId,
      kind: 'registered' as const,
      status: 'active',
      displayName: account.displayName,
      avatarEmoji: account.avatarEmoji,
      createdAt: account.createdAt,
      account: account.accountDisplay,
      email: null,
      authMethods: ['password'],
    };
  }

  updateProfile(
    userId: string,
    patch: { displayName?: string; avatarEmoji?: string },
  ) {
    const data = this.load();
    const account = data.accounts.find((a) => a.userId === userId);
    if (!account) return null;
    if (patch.displayName !== undefined) {
      account.displayName = patch.displayName.slice(0, 64) || account.accountDisplay;
    }
    if (patch.avatarEmoji !== undefined) {
      account.avatarEmoji = patch.avatarEmoji.slice(0, 16) || null;
    }
    account.updatedAt = new Date().toISOString();
    this.audit(data, 'profile_updated', account);
    this.save(data);
    return this.profile(userId);
  }

  listSessions(userId: string) {
    const data = this.load();
    return data.sessions
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((s) => ({
        id: s.sessionId,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        revokedAt: s.revokedAt,
        userAgent: s.userAgent,
        clientLabel: s.clientLabel,
        lastSeenAt: s.lastSeenAt,
      }));
  }

  revokeSessionById(userId: string, sessionId: string): boolean {
    const data = this.load();
    const session = data.sessions.find(
      (s) => s.sessionId === sessionId && s.userId === userId && !s.revokedAt,
    );
    if (!session) return false;
    session.revokedAt = new Date().toISOString();
    this.save(data);
    return true;
  }

  revokeOtherSessions(userId: string, keepSessionId: string): number {
    const data = this.load();
    let n = 0;
    for (const s of data.sessions) {
      if (s.userId === userId && s.sessionId !== keepSessionId && !s.revokedAt) {
        s.revokedAt = new Date().toISOString();
        n += 1;
      }
    }
    if (n > 0) this.save(data);
    return n;
  }

  listAudit(userId: string, limit = 30) {
    const data = this.load();
    return data.audit
      .filter((a) => a.userId === userId)
      .slice(-limit)
      .reverse()
      .map((a) => ({
        eventType: a.eventType,
        detail: a.detail,
        createdAt: a.createdAt,
        clientIp: a.clientIp,
      }));
  }
}
