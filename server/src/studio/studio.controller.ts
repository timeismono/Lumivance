import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
} from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { StudioService } from './studio.service';

@Controller('v1/studio')
export class StudioController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly studioService: StudioService,
  ) {}

  @Get('policy')
  policy() {
    return this.studioService.policy();
  }

  @Post('propose')
  propose(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { requirement: string },
  ) {
    const me = this.identityService.me(authorization);
    return this.studioService.propose(me.spaceId, body.requirement ?? '');
  }

  @Get('candidates')
  list(@Headers('authorization') authorization?: string) {
    const me = this.identityService.me(authorization);
    return this.studioService.list(me.spaceId);
  }

  @Get('candidates/:id')
  get(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = this.identityService.me(authorization);
    return this.studioService.get(me.spaceId, id);
  }

  @Post('candidates/:id/install-test')
  installTest(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = this.identityService.me(authorization);
    return this.studioService.installTest(me.spaceId, id);
  }

  @Post('candidates/:id/publish')
  publish(
    @Headers('authorization') authorization: string | undefined,
    @Headers('x-request-id') requestId: string | undefined,
    @Param('id') id: string,
    @Body() body: { approvalToken?: string },
  ) {
    const me = this.identityService.me(authorization);
    return this.studioService.publish(
      me.spaceId,
      me.userId,
      id,
      body.approvalToken,
      requestId,
    );
  }

  @Post('modules/:moduleId/rollback')
  rollback(
    @Headers('authorization') authorization: string | undefined,
    @Headers('x-request-id') requestId: string | undefined,
    @Param('moduleId') moduleId: string,
    @Body() body: { approvalToken?: string },
  ) {
    const me = this.identityService.me(authorization);
    return this.studioService.rollback(
      me.spaceId,
      me.userId,
      moduleId,
      body.approvalToken,
      requestId,
    );
  }

  @Post('candidates/:id/reject')
  reject(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = this.identityService.me(authorization);
    return this.studioService.reject(me.spaceId, id);
  }

  @Post('candidates/:id/discard')
  discard(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = this.identityService.me(authorization);
    return this.studioService.discard(me.spaceId, id);
  }
}
