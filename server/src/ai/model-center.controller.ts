import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { ModelCenterService } from './model-center.service';
import type { ProviderKind } from './credential-vault';

@Controller('v1/ai/center')
export class ModelCenterController {
  constructor(
    private readonly identity: IdentityService,
    private readonly center: ModelCenterService,
  ) {}

  private async me(authorization?: string) {
    const session = await this.identity.me(authorization);
    if (!session) throw new UnauthorizedException({ code: 'UNAUTHENTICATED' });
    return session;
  }

  @Get('providers')
  async providers(@Headers('authorization') authorization?: string) {
    const me = await this.me(authorization);
    return this.center.listProviders(me.userId, me.spaceId);
  }

  @Post('providers')
  async addProvider(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      kind: ProviderKind;
      label?: string;
      baseUrl: string;
      apiKey?: string;
      trustedLocal?: boolean;
    },
  ) {
    const me = await this.me(authorization);
    return this.center.addProvider(me.userId, me.spaceId, body);
  }

  @Patch('providers/:id')
  async patchProvider(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body()
    body: {
      label?: string;
      baseUrl?: string;
      apiKey?: string | null;
      enabled?: boolean;
      trustedLocal?: boolean;
    },
  ) {
    const me = await this.me(authorization);
    return this.center.updateProvider(me.userId, me.spaceId, id, body);
  }

  @Delete('providers/:id')
  async deleteProvider(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.me(authorization);
    return this.center.deleteProvider(me.userId, me.spaceId, id);
  }

  @Post('providers/:id/test')
  async testProvider(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: { model?: string },
  ) {
    const me = await this.me(authorization);
    return this.center.testProvider(me.userId, me.spaceId, id, body?.model);
  }

  @Post('providers/:id/models/fetch')
  async fetchModels(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.me(authorization);
    return this.center.fetchRemoteModels(me.userId, me.spaceId, id);
  }

  @Get('models')
  async models(@Headers('authorization') authorization?: string) {
    const me = await this.me(authorization);
    return this.center.listModels(me.userId, me.spaceId);
  }

  @Post('models')
  async addModel(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      providerId: string;
      modelId: string;
      displayName?: string;
      role?: 'default' | 'fallback' | 'voice' | 'image' | 'embedding' | 'none';
      notes?: string;
    },
  ) {
    const me = await this.me(authorization);
    return this.center.addModel(me.userId, me.spaceId, body);
  }

  @Post('models/:id/role')
  async setRole(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: { role: 'default' | 'fallback' | 'voice' | 'image' | 'embedding' | 'none' },
  ) {
    const me = await this.me(authorization);
    return this.center.setRole(me.userId, me.spaceId, id, body.role);
  }

  @Delete('models/:id')
  async deleteModel(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.me(authorization);
    return this.center.deleteModel(me.userId, me.spaceId, id);
  }

  @Get('usage')
  async usage(@Headers('authorization') authorization?: string) {
    const me = await this.me(authorization);
    return this.center.usageSummary(me.userId, me.spaceId);
  }

  @Post('budget')
  async budget(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      maxRequestsPerDay?: number | null;
      maxTokensPerDay?: number | null;
      warnAtRequestRatio?: number;
    },
  ) {
    const me = await this.me(authorization);
    return this.center.setBudget(me.userId, me.spaceId, body);
  }

  @Get('route')
  async route(
    @Headers('authorization') authorization: string | undefined,
    @Param() _unused?: unknown,
  ) {
    const me = await this.me(authorization);
    return this.center.resolveRoute(me.userId, me.spaceId);
  }

  @Post('route')
  async routePost(
    @Headers('authorization') authorization: string | undefined,
    @Body() body?: { model?: string; providerId?: string },
  ) {
    const me = await this.me(authorization);
    // providerId present = tap-to-select, persist as active route.
    if (body?.providerId && body?.model) {
      return this.center.selectRoute(me.userId, me.spaceId, body.providerId, body.model);
    }
    return this.center.resolveRoute(me.userId, me.spaceId, body?.model);
  }
}
