import { Controller, Get, Headers } from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { SuggestService } from './suggest.service';

@Controller('v1/suggest')
export class SuggestController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly suggestService: SuggestService,
  ) {}

  @Get('policy')
  policy() {
    return this.suggestService.policy();
  }

  @Get('today')
  async today(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.suggestService.forToday(me.spaceId);
  }
}
