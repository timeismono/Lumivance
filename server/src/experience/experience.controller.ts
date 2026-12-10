import { Body, Controller, Delete, Get, Headers, Param, Post, Put, Query } from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { ExperienceService } from './experience.service';
import type { PersonalConfig, ThemePack } from './personal-config.types';

@Controller('v1/experience')
export class ExperienceController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly experienceService: ExperienceService,
  ) {}

  @Get('policy')
  policy() {
    return this.experienceService.policy();
  }

  @Get('prefs')
  async get(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.get(me.spaceId);
  }

  @Put('prefs')
  async put(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: Partial<{
      themeMode: 'system' | 'light' | 'dark';
      density: 'comfortable' | 'compact';
      navOrder: string[];
      hiddenNav: string[];
      homeSections: string[];
    }>,
  ) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.update(me.spaceId, body);
  }

  @Post('prefs/reset')
  async reset(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.reset(me.spaceId);
  }

  @Get('config')
  async getConfig(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.getConfig(me.spaceId);
  }

  @Put('config/draft')
  async saveDraft(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: Partial<PersonalConfig>,
  ) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.saveDraft(me.spaceId, body);
  }

  @Post('config/draft/cancel')
  async cancelDraft(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.cancelDraft(me.spaceId);
  }

  @Post('config/apply')
  async apply(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { name?: string; patch?: Partial<PersonalConfig> },
  ) {
    const me = await this.identityService.me(authorization);
    if (body?.patch && Object.keys(body.patch).length) {
      return this.experienceService.applyConfigPatch(me.spaceId, body.patch, body.name);
    }
    return this.experienceService.applyDraft(me.spaceId, body?.name);
  }

  @Post('config/reset')
  async resetConfig(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.resetConfig(me.spaceId);
  }

  @Post('config/presets/:presetId')
  async preset(
    @Headers('authorization') authorization: string | undefined,
    @Param('presetId') presetId: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.applyPreset(me.spaceId, decodeURIComponent(presetId));
  }

  @Get('config/history')
  async history(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.history(me.spaceId);
  }

  @Post('config/history/:id/restore')
  async restore(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.restore(me.spaceId, id);
  }

  @Get('themes')
  async themes(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.privateThemes(me.spaceId);
  }

  @Post('themes')
  async saveTheme(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { name: string },
  ) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.saveTheme(me.spaceId, body?.name);
  }

  @Post('themes/:id/apply')
  async applyTheme(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.applyTheme(me.spaceId, id);
  }

  @Delete('themes/:id')
  async deleteTheme(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.deleteTheme(me.spaceId, id);
  }

  @Get('theme-pack')
  async exportPack(
    @Headers('authorization') authorization: string | undefined,
    @Query('name') name?: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.exportPack(me.spaceId, name);
  }

  @Post('theme-pack/import')
  async importPack(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { pack: ThemePack; apply?: boolean },
  ) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.importPack(me.spaceId, body.pack, !!body.apply);
  }

  @Post('config/recover')
  async recover(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.recover(me.spaceId);
  }

  @Post('config/diff')
  async diff(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { other?: PersonalConfig },
  ) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.diff(me.spaceId, body?.other);
  }

  @Post('design')
  async design(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { requirement: string; model?: string },
  ) {
    const me = await this.identityService.me(authorization);
    return this.experienceService.design(me.spaceId, body?.requirement, body?.model);
  }
}
