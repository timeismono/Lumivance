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
  async listDiaries(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.personalService.listDiaries(me.spaceId);
  }

  @Post('diaries')
  async createDiary(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { title: string; body: string; mood?: string | null },
  ) {
    const me = await this.identityService.me(authorization);
    return this.personalService.createDiary(me.spaceId, body);
  }

  @Patch('diaries/:id')
  async updateDiary(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: { title: string; body: string; mood?: string | null },
  ) {
    const me = await this.identityService.me(authorization);
    return this.personalService.updateDiary(me.spaceId, id, body);
  }

  @Delete('diaries/:id')
  async deleteDiary(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.personalService.deleteDiary(me.spaceId, id);
  }

  @Get('album')
  async listAlbum(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.personalService.listAlbum(me.spaceId);
  }

  @Post('album')
  async addAlbum(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { localUriHint: string; caption?: string | null },
  ) {
    const me = await this.identityService.me(authorization);
    return this.personalService.addAlbum(me.spaceId, body);
  }

  @Delete('album/:id')
  async deleteAlbum(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.personalService.deleteAlbum(me.spaceId, id);
  }

  @Get('interests')
  async listInterests(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.personalService.listInterests(me.spaceId);
  }

  @Post('interests')
  async addInterest(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { name: string },
  ) {
    const me = await this.identityService.me(authorization);
    return this.personalService.addInterest(me.spaceId, body.name);
  }

  @Delete('interests/:id')
  async deleteInterest(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.personalService.deleteInterest(me.spaceId, id);
  }
}
