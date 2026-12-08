import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import {
  canAccessSpace,
  createGuestIdentity,
  resolveSession,
  revokeSession,
} from './identity.memory';

@Injectable()
export class IdentityService {
  createGuest() {
    return createGuestIdentity();
  }

  me(authorization?: string) {
    const token = extractBearer(authorization);
    const session = resolveSession(token);
    if (!session || !session.spaceId) {
      throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
    }
    return {
      userId: session.userId,
      spaceId: session.spaceId,
      kind: 'guest' as const,
    };
  }

  logout(authorization?: string) {
    const token = extractBearer(authorization);
    const ok = revokeSession(token);
    if (!ok) {
      throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
    }
    return { ok: true };
  }

  assertSpaceAccess(authorization: string | undefined, spaceId: string) {
    const token = extractBearer(authorization);
    const session = resolveSession(token);
    if (!session) {
      throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
    }
    if (!canAccessSpace(session.userId, spaceId)) {
      throw new ForbiddenException({ code: 'FORBIDDEN' });
    }
    return session;
  }
}

function extractBearer(authorization?: string): string {
  if (!authorization || !authorization.startsWith('Bearer ')) {
    throw new UnauthorizedException({ code: 'AUTH_REQUIRED' });
  }
  return authorization.slice('Bearer '.length).trim();
}
