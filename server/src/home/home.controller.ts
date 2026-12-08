import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { HomeService } from './home.service';

@Controller('v1/home')
export class HomeController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly homeService: HomeService,
  ) {}

  @Get('profile')
  profile(@Headers('authorization') authorization?: string) {
    const me = this.identityService.me(authorization);
    return this.homeService.profile(me.spaceId);
  }

  @Patch('profile')
  updateProfile(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { displayName?: string },
  ) {
    const me = this.identityService.me(authorization);
    return this.homeService.updateProfile(me.spaceId, body.displayName);
  }

  @Get('shopping')
  listShopping(@Headers('authorization') authorization?: string) {
    const me = this.identityService.me(authorization);
    return this.homeService.listShopping(me.spaceId);
  }

  @Post('shopping')
  addShopping(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { title: string; qty?: string | null },
  ) {
    const me = this.identityService.me(authorization);
    return this.homeService.addShopping(me.spaceId, body.title, body.qty);
  }

  @Patch('shopping/:id')
  updateShopping(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: Partial<{ title: string; qty: string | null; done: boolean }>,
  ) {
    const me = this.identityService.me(authorization);
    return this.homeService.updateShopping(me.spaceId, id, body);
  }

  @Delete('shopping/:id')
  deleteShopping(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = this.identityService.me(authorization);
    return this.homeService.deleteShopping(me.spaceId, id);
  }

  @Get('sharing-boundary')
  sharingBoundary() {
    return {
      mode: 'single_local',
      multiUserShare: false,
      notes: [
        'P16 keeps a single-person household archive',
        'No invite / join / realtime share APIs in this round',
      ],
    };
  }
}
