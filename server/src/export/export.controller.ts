import { Controller, Get, Headers } from '@nestjs/common';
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
}
