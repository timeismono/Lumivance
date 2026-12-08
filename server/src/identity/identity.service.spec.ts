import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { IdentityService } from './identity.service';

describe('IdentityService', () => {
  const service = new IdentityService();

  it('creates isolated guest spaces and rejects cross access', () => {
    const a = service.createGuest();
    const b = service.createGuest();

    const meA = service.me(`Bearer ${a.sessionToken}`);
    expect(meA.userId).toBe(a.userId);
    expect(meA.spaceId).toBe(a.spaceId);

    expect(() =>
      service.assertSpaceAccess(`Bearer ${a.sessionToken}`, b.spaceId),
    ).toThrow(ForbiddenException);

    service.logout(`Bearer ${a.sessionToken}`);
    expect(() => service.me(`Bearer ${a.sessionToken}`)).toThrow(
      UnauthorizedException,
    );
  });
});
