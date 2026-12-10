import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { IdentityService } from './identity.service';

// Exercise the in-memory guest lifecycle independently of the SQL driver.
jest.mock('../db/client', () => ({ isDatabaseConfigured: () => false }));

describe('IdentityService (in-memory)', () => {
  const service = new IdentityService();

  it('creates isolated guest spaces and rejects cross access', async () => {
    const a = await service.createGuest();
    const b = await service.createGuest();

    const authorization = `Bearer ${a.accessToken}`;
    const meA = await service.me(authorization);
    expect(meA.userId).toBe(a.userId);
    expect(meA.spaceId).toBe(a.spaceId);

    await expect(
      service.assertSpaceAccess(authorization, b.spaceId),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await service.logout(authorization);
    await expect(service.me(authorization)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
