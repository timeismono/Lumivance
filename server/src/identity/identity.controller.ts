import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { IdentityService } from './identity.service';

@Controller('v1/identity')
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @Get('capabilities')
  capabilities() {
    return this.identityService.capabilities();
  }

  @Post('guest')
  createGuest() {
    return this.identityService.createGuest();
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

  @Post('token/refresh')
  refresh(@Body() body: { refreshToken?: string }) {
    return this.identityService.refresh(body?.refreshToken || '');
  }

  /** Negative-path probe for isolation tests. */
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
