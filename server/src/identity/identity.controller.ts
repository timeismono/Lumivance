import { Controller, Get, Headers, Param, Post } from '@nestjs/common';
import { IdentityService } from './identity.service';

@Controller('v1/identity')
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @Post('guest')
  createGuest() {
    return this.identityService.createGuest();
  }

  @Get('me')
  me(@Headers('authorization') authorization?: string) {
    return this.identityService.me(authorization);
  }

  @Post('logout')
  logout(@Headers('authorization') authorization?: string) {
    return this.identityService.logout(authorization);
  }

  /** Negative-path probe for isolation tests. */
  @Get('spaces/:spaceId/probe')
  probe(
    @Param('spaceId') spaceId: string,
    @Headers('authorization') authorization?: string,
  ) {
    this.identityService.assertSpaceAccess(authorization, spaceId);
    return { ok: true, spaceId };
  }
}
