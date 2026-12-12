import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { ModulesService } from './modules.service';

@Controller('v1/modules')
export class ModulesController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly modulesService: ModulesService,
  ) {}

  @Get('policy')
  policy() {
    return this.modulesService.policy();
  }

  @Post('validate')
  validate(@Body() body: unknown) {
    return this.modulesService.validate(body);
  }

  @Get()
  async list(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.modulesService.list(me.spaceId);
  }

  @Post('install')
  async install(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: unknown,
  ) {
    const me = await this.identityService.me(authorization);
    return this.modulesService.install(me.spaceId, body);
  }

  @Patch(':moduleId/status')
  async setStatus(
    @Headers('authorization') authorization: string | undefined,
    @Param('moduleId') moduleId: string,
    @Body() body: { status: 'active' | 'disabled' },
  ) {
    const me = await this.identityService.me(authorization);
    return this.modulesService.setStatus(me.spaceId, moduleId, body.status);
  }

  @Delete(':moduleId')
  async uninstall(
    @Headers('authorization') authorization: string | undefined,
    @Param('moduleId') moduleId: string,
    @Query('deleteData') deleteData?: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.modulesService.uninstall(
      me.spaceId,
      moduleId,
      deleteData === '1',
    );
  }

  @Get(':moduleId/records')
  async listRecords(
    @Headers('authorization') authorization: string | undefined,
    @Param('moduleId') moduleId: string,
    @Query('env') env?: 'test' | 'prod',
  ) {
    const me = await this.identityService.me(authorization);
    return this.modulesService.listRecords(me.spaceId, moduleId, env);
  }

  @Post(':moduleId/records')
  async createRecord(
    @Headers('authorization') authorization: string | undefined,
    @Param('moduleId') moduleId: string,
    @Body() body: { values: Record<string, unknown> },
  ) {
    const me = await this.identityService.me(authorization);
    return this.modulesService.createRecord(
      me.spaceId,
      moduleId,
      body.values ?? {},
    );
  }

  @Patch(':moduleId/records/:recordId')
  async updateRecord(
    @Headers('authorization') authorization: string | undefined,
    @Param('moduleId') moduleId: string,
    @Param('recordId') recordId: string,
    @Body() body: { values: Record<string, unknown> },
  ) {
    const me = await this.identityService.me(authorization);
    return this.modulesService.updateRecord(
      me.spaceId,
      moduleId,
      recordId,
      body.values ?? {},
    );
  }

  @Delete(':moduleId/records/:recordId')
  async deleteRecord(
    @Headers('authorization') authorization: string | undefined,
    @Param('moduleId') moduleId: string,
    @Param('recordId') recordId: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.modulesService.deleteRecord(me.spaceId, moduleId, recordId);
  }

  @Post(':moduleId/upgrade/preview')
  async previewUpgrade(
    @Headers('authorization') authorization: string | undefined,
    @Param('moduleId') moduleId: string,
    @Body() body: { manifest: unknown },
  ) {
    const me = await this.identityService.me(authorization);
    return this.modulesService.previewUpgrade(
      me.spaceId,
      moduleId,
      body.manifest,
    );
  }

  @Post(':moduleId/upgrade/confirm')
  async confirmUpgrade(
    @Headers('authorization') authorization: string | undefined,
    @Param('moduleId') moduleId: string,
    @Body()
    body: {
      manifest: unknown;
      confirmDestructive?: boolean;
      confirmPermissionExpansion?: boolean;
    },
  ) {
    const me = await this.identityService.me(authorization);
    return this.modulesService.confirmUpgrade(me.spaceId, moduleId, body.manifest, {
      confirmDestructive: body.confirmDestructive,
      confirmPermissionExpansion: body.confirmPermissionExpansion,
    });
  }
}
