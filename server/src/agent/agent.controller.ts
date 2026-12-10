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
import { AgentService } from './agent.service';

@Controller('v1/agent')
export class AgentController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly agentService: AgentService,
  ) {}

  @Get('policy')
  policy() {
    return this.agentService.policy();
  }

  @Post('preauth')
  async createPreauth(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      allowedCapabilities?: string[];
      maxSteps?: number;
      maxWrites?: number;
      ttlMs?: number;
    },
  ) {
    const me = await this.identityService.me(authorization);
    return this.agentService.createPreauth(me.spaceId, me.userId, body);
  }

  @Get('preauth')
  async listPreauth(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.agentService.listPreauth(me.spaceId, me.userId);
  }

  @Delete('preauth/:id')
  async revokePreauth(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.agentService.revokePreauth(me.spaceId, me.userId, id);
  }

  @Post('runs/morning-brief')
  async morningBrief(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: { preauthGrantId?: string; includeTodoWrite?: boolean },
  ) {
    const me = await this.identityService.me(authorization);
    return this.agentService.createMorningBrief(me.spaceId, me.userId, body);
  }

  @Post('runs')
  async createRun(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      title: string;
      goal?: string;
      steps: Array<{
        capabilityId: string;
        params?: Record<string, unknown>;
        idempotencyKey?: string;
      }>;
      preauthGrantId?: string;
      maxWrites?: number;
      maxSteps?: number;
      maxToolCalls?: number;
      maxRetries?: number;
      maxDurationMs?: number;
      maxTokenBudget?: number;
    },
  ) {
    const me = await this.identityService.me(authorization);
    return this.agentService.createCustomRun(me.spaceId, me.userId, body);
  }

  @Post('plan')
  async proposePlan(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { goal: string },
  ) {
    const me = await this.identityService.me(authorization);
    return this.agentService.proposePlan(me.spaceId, me.userId, body.goal);
  }

  @Post('runs/from-goal')
  async fromGoal(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { goal: string; title?: string; includeWrite?: boolean },
  ) {
    const me = await this.identityService.me(authorization);
    return this.agentService.createFromGoal(me.spaceId, me.userId, {
      ...body,
      includeWrite: body.includeWrite ?? true,
    });
  }

  @Get('runs')
  async listRuns(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.agentService.listRuns(me.spaceId, me.userId);
  }

  @Get('runs/:id')
  async getRun(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.agentService.getRun(me.spaceId, id);
  }

  @Post('runs/:id/tick')
  async tick(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: { approvalToken?: string; stepId?: string },
  ) {
    const me = await this.identityService.me(authorization);
    return this.agentService.tick(me.spaceId, me.userId, id, body);
  }

  @Post('runs/:id/cancel')
  async cancel(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.agentService.cancel(me.spaceId, me.userId, id);
  }

  @Post('runs/:id/pause')
  async pause(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.agentService.pause(me.spaceId, me.userId, id);
  }

  @Post('runs/:id/resume')
  async resume(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.agentService.resume(me.spaceId, me.userId, id);
  }
}
