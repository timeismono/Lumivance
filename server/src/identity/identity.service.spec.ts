import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { IdentityService } from './identity.service';

describe('IdentityService', () => {
  const service = new IdentityService();

  it('creates isolated guest spaces and rejects cross access', async () => {
    const a = await service.createGuest();
    const b = await service.createGuest();

    const meA = await service.me(\Bearer \);
    expect(meA.userId).toBe(a.userId);
    expect(meA.spaceId).toBe(a.spaceId);

    await expect(
      service.assertSpaceAccess(\Bearer \, b.spaceId),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await service.logout(\Bearer \);
    await expect(service.me(\Bearer \)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
