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
  settings(@Headers('authorization') authorization?: string) {
    const me = this.identityService.me(authorization);
    return this.memoryService.getSettings(me.spaceId);
  }

  @Patch('settings')
  setSettings(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { enabled: boolean },
  ) {
    const me = this.identityService.me(authorization);
    return this.memoryService.setEnabled(me.spaceId, !!body.enabled);
  }

  @Get('search')
  search(
    @Headers('authorization') authorization: string | undefined,
    @Query('q') q = '',
  ) {
    const me = this.identityService.me(authorization);
    return this.memoryService.search(me.spaceId, q);
  }

  @Get('context')
  context(@Headers('authorization') authorization?: string) {
    const me = this.identityService.me(authorization);
    return this.memoryService.context(me.spaceId);
  }

  @Get()
  list(
    @Headers('authorization') authorization?: string,
    @Query('includeRevoked') includeRevoked?: string,
  ) {
    const me = this.identityService.me(authorization);
    return this.memoryService.list(me.spaceId, includeRevoked === '1');
  }

  @Post()
  create(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      content: string;
      purpose?: string;
      sensitivity?: 'low' | 'medium' | 'high';
      status?: 'candidate' | 'confirmed';
    },
  ) {
    const me = this.identityService.me(authorization);
    return this.memoryService.create(me.spaceId, body);
  }

  @Patch(':id')
  update(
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
    const me = this.identityService.me(authorization);
    return this.memoryService.update(me.spaceId, id, body);
  }

  @Delete(':id')
  revoke(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = this.identityService.me(authorization);
    return this.memoryService.revoke(me.spaceId, id);
  }
}
