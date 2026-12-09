import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { ExportService } from './export.service';

@Controller('v1/data')
export class ExportController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly exportService: ExportService,
  ) {}

  @Get('export-preview')
  preview(@Headers('authorization') authorization?: string) {
    const me = this.identityService.me(authorization);
    return this.exportService.buildPreview(me.userId, me.spaceId);
  }

  @Get('export')
  exportArchive(@Headers('authorization') authorization?: string) {
    const me = this.identityService.me(authorization);
    return this.exportService.buildArchive(me.userId, me.spaceId);
  }

  @Post('delete-space')
  deleteSpace(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { confirm?: string },
  ) {
    const me = this.identityService.me(authorization);
    return this.exportService.wipeSpace(me.userId, me.spaceId, body?.confirm);
  }
}
