import { Body, Controller, Get, Headers, Post, Put } from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { ExperienceService } from './experience.service';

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
}
