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
import { MemoryService } from './memory.service';

@Controller('v1/memory')
export class MemoryController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly memoryService: MemoryService,
  ) {}

  @Get('policy')
  policy() {
    return this.memoryService.policy();
  }

  @Get('settings')
  async settings(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.memoryService.getSettings(me.spaceId);
  }

  @Patch('settings')
  async setSettings(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { enabled: boolean },
  ) {
    const me = await this.identityService.me(authorization);
    return this.memoryService.setEnabled(me.spaceId, !!body.enabled);
  }

  @Get('search')
  async search(
    @Headers('authorization') authorization: string | undefined,
    @Query('q') q = '',
  ) {
    const me = await this.identityService.me(authorization);
    return this.memoryService.search(me.spaceId, q);
  }

  @Get('context')
  async context(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.memoryService.context(me.spaceId);
  }

  @Get()
  async list(
    @Headers('authorization') authorization?: string,
    @Query('includeRevoked') includeRevoked?: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.memoryService.list(me.spaceId, includeRevoked === '1');
  }

  @Post()
  async create(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      content: string;
      purpose?: string;
      sensitivity?: 'low' | 'medium' | 'high';
      status?: 'candidate' | 'confirmed';
    },
  ) {
    const me = await this.identityService.me(authorization);
    return this.memoryService.create(me.spaceId, body);
  }

  @Patch(':id')
  async update(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body()
    body: Partial<{
      content: string;
      purpose: string;
      sensitivity: 'low' | 'medium' | 'high';
      status: 'candidate' | 'confirmed';
    }>,
  ) {
    const me = await this.identityService.me(authorization);
    return this.memoryService.update(me.spaceId, id, body);
  }

  @Delete(':id')
  async revoke(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.memoryService.revoke(me.spaceId, id);
  }
}
