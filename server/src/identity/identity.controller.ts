import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { IdentityService } from './identity.service';
import { IdentityCenterService } from './identity-center.service';
import type { ConflictPolicy } from '../privacy/space-migrate';

@Controller('v1/identity')
export class IdentityController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly center: IdentityCenterService,
  ) {}

  @Get('capabilities')
  capabilities() {
    return this.identityService.capabilities();
  }

  @Post('guest')
  createGuest(@Req() req: Request) {
    return this.identityService.createGuest(clientMeta(req));
  }

  @Get('me')
  async me(@Headers('authorization') authorization?: string) {
    return await this.identityService.me(authorization);
  }

  @Post('logout')
  async logout(@Headers('authorization') authorization?: string) {
    return await this.identityService.logout(authorization);
  }

  @Post('otp/request')
  requestOtp(@Body() body: { email?: string; purpose?: string }, @Req() req: Request) {
    return this.identityService.requestEmailOtp(
      { email: body?.email || '', purpose: body?.purpose },
      clientMeta(req),
    );
  }

  @Post('otp/verify')
  verifyOtp(
    @Body()
    body: {
      challengeId?: string;
      code?: string;
      consentAccepted?: boolean;
    },
    @Req() req: Request,
  ) {
    return this.identityService.verifyEmailOtp(
      {
        challengeId: body?.challengeId || '',
        code: body?.code || '',
        consentAccepted: body?.consentAccepted,
      },
      clientMeta(req),
    );
  }

  @Post('password/register')
  registerWithPassword(
    @Body()
    body: { account?: string; password?: string; consentAccepted?: boolean },
    @Req() req: Request,
  ) {
    return this.identityService.registerWithPassword(
      {
        account: body?.account || '',
        password: body?.password || '',
        consentAccepted: body?.consentAccepted,
      },
      clientMeta(req),
    );
  }

  @Post('password/login')
  loginWithPassword(
    @Body() body: { account?: string; password?: string },
    @Req() req: Request,
  ) {
    return this.identityService.loginWithPassword(
      { account: body?.account || '', password: body?.password || '' },
      clientMeta(req),
    );
  }

  @Post('token/refresh')
  refresh(@Body() body: { refreshToken?: string }, @Req() req: Request) {
    return this.identityService.refresh(body?.refreshToken || '', clientMeta(req));
  }

  @Get('profile')
  profile(@Headers('authorization') authorization?: string) {
    return this.center.profile(authorization);
  }

  @Patch('profile')
  updateProfile(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { displayName?: string; avatarEmoji?: string },
  ) {
    return this.center.updateProfile(authorization, body || {});
  }

  @Get('sessions')
  listSessions(@Headers('authorization') authorization?: string) {
    return this.center.listSessions(authorization);
  }

  @Post('sessions/:sessionId/revoke')
  revokeSession(
    @Headers('authorization') authorization: string | undefined,
    @Param('sessionId') sessionId: string,
  ) {
    return this.center.revokeSession(authorization, sessionId);
  }

  @Post('sessions/revoke-others')
  revokeOthers(@Headers('authorization') authorization?: string) {
    return this.center.revokeOtherSessions(authorization);
  }

  @Get('security/events')
  securityEvents(@Headers('authorization') authorization?: string) {
    return this.center.securityEvents(authorization);
  }

  @Get('migration/catalog')
  migrationCatalog() {
    return this.center.migrationCatalog();
  }

  @Get('migration/scan')
  migrationScan(
    @Headers('authorization') authorization: string | undefined,
    @Query('spaceId') spaceId?: string,
  ) {
    return this.center.scanGuestSpace(authorization, spaceId);
  }

  @Post('migration/preview')
  migrationPreview(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      sourceSpaceId?: string;
      categories?: string[];
      idempotencyKey?: string;
      sourceGuestAccessToken?: string;
    },
  ) {
    return this.center.migrationPreview(authorization, body || {});
  }

  @Post('migration/execute')
  migrationExecute(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      jobId?: string;
      categories?: string[];
      conflictPolicy?: ConflictPolicy;
      sourceDisposition?: 'retain' | 'wipe_after_success';
      confirmPhrase?: string;
    },
  ) {
    return this.center.migrationExecute(authorization, body || {});
  }

  @Get('migration/:jobId')
  migrationStatus(
    @Headers('authorization') authorization: string | undefined,
    @Param('jobId') jobId: string,
  ) {
    return this.center.migrationStatus(authorization, jobId);
  }

  @Get('spaces/:spaceId/probe')
  async probe(
    @Param('spaceId') spaceId: string,
    @Headers('authorization') authorization?: string,
  ) {
    await this.identityService.assertSpaceAccess(authorization, spaceId);
    return { ok: true, spaceId };
  }
}

function clientMeta(req: Request) {
  const fwd = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0];
  return {
    ip: fwd?.trim() || req.ip || req.socket.remoteAddress,
    userAgent: req.headers['user-agent'],
  };
}
