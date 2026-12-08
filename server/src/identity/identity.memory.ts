import { createHash, randomBytes, randomUUID } from 'crypto';

export type IdentityBundle = {
  userId: string;
  spaceId: string;
  sessionToken: string;
  expiresAt: string;
  kind: 'guest';
};

type SessionRow = {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt?: Date;
};

const users = new Map<string, { id: string; kind: 'guest' | 'registered' }>();
const spaces = new Map<string, { id: string; ownerUserId: string }>();
const memberships = new Map<string, { spaceId: string; userId: string; role: string }>();
const sessions = new Map<string, SessionRow>();

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function createGuestIdentity(): IdentityBundle {
  const userId = randomUUID();
  const spaceId = randomUUID();
  const sessionId = randomUUID();
  const sessionToken = randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000);

  users.set(userId, { id: userId, kind: 'guest' });
  spaces.set(spaceId, { id: spaceId, ownerUserId: userId });
  memberships.set(`${spaceId}:${userId}`, {
    spaceId,
    userId,
    role: 'owner',
  });
  sessions.set(sessionId, {
    id: sessionId,
    userId,
    tokenHash: hashToken(sessionToken),
    expiresAt,
  });

  return {
    userId,
    spaceId,
    sessionToken,
    expiresAt: expiresAt.toISOString(),
    kind: 'guest',
  };
}

export function resolveSession(token: string) {
  const tokenHash = hashToken(token);
  for (const session of sessions.values()) {
    if (session.tokenHash !== tokenHash) continue;
    if (session.revokedAt) return null;
    if (session.expiresAt.getTime() < Date.now()) return null;
    const space = [...spaces.values()].find((s) => s.ownerUserId === session.userId);
    return {
      userId: session.userId,
      spaceId: space?.id,
      sessionId: session.id,
    };
  }
  return null;
}

export function revokeSession(token: string): boolean {
  const tokenHash = hashToken(token);
  for (const session of sessions.values()) {
    if (session.tokenHash === tokenHash) {
      session.revokedAt = new Date();
      return true;
    }
  }
  return false;
}

/** Test helper: attempt cross-user space access. */
export function canAccessSpace(userId: string, spaceId: string): boolean {
  const key = `${spaceId}:${userId}`;
  return memberships.has(key);
}
