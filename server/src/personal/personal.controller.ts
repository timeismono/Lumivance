import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Post,
} from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { PersonalService } from './personal.service';

@Controller('v1/personal')
export class PersonalController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly personalService: PersonalService,
  ) {}

  @Get('policy')
  policy() {
    return this.personalService.policy();
  }

  @Get('diaries')
  listDiaries(@Headers('authorization') authorization?: string) {
    const me = this.identityService.me(authorization);
    return this.personalService.listDiaries(me.spaceId);
  }

  @Post('diaries')
  createDiary(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { title: string; body: string; mood?: string | null },
  ) {
    const me = this.identityService.me(authorization);
    return this.personalService.createDiary(me.spaceId, body);
  }

  @Delete('diaries/:id')
  deleteDiary(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = this.identityService.me(authorization);
    return this.personalService.deleteDiary(me.spaceId, id);
  }

  @Get('album')
  listAlbum(@Headers('authorization') authorization?: string) {
    const me = this.identityService.me(authorization);
    return this.personalService.listAlbum(me.spaceId);
  }

  @Post('album')
  addAlbum(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { localUriHint: string; caption?: string | null },
  ) {
    const me = this.identityService.me(authorization);
    return this.personalService.addAlbum(me.spaceId, body);
  }

  @Delete('album/:id')
  deleteAlbum(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = this.identityService.me(authorization);
    return this.personalService.deleteAlbum(me.spaceId, id);
  }

  @Get('interests')
  listInterests(@Headers('authorization') authorization?: string) {
    const me = this.identityService.me(authorization);
    return this.personalService.listInterests(me.spaceId);
  }

  @Post('interests')
  addInterest(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { name: string },
  ) {
    const me = this.identityService.me(authorization);
    return this.personalService.addInterest(me.spaceId, body.name);
  }

  @Delete('interests/:id')
  deleteInterest(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = this.identityService.me(authorization);
    return this.personalService.deleteInterest(me.spaceId, id);
  }
}
