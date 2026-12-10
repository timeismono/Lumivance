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
import { AutomationService } from './automation.service';
import type { AutomationTriggerKind } from './automation.types';

@Controller('v1/automation')
export class AutomationController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly automationService: AutomationService,
  ) {}

  @Get('policy')
  policy() {
    return this.automationService.policy();
  }

  @Post('seed')
  async seed(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.automationService.seedBuiltins(me.spaceId, me.userId);
  }

  @Post('poll/due')
  async pollDue(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.automationService.pollDue(me.spaceId, me.userId);
  }

  @Get('runs')
  async runs(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.automationService.listRuns(me.spaceId, me.userId);
  }

  @Post()
  async create(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      title: string;
      description?: string;
      trigger: {
        kind: AutomationTriggerKind;
        at?: string;
        dayOfWeek?: number;
        dayOfMonth?: number;
        timezone?: string;
        eventName?: string;
      };
      workflowId?: string;
      builtin?:
        | 'daily_life_brief'
        | 'weekly_todo_summary'
        | 'weekly_grocery_draft';
    },
  ) {
    const me = await this.identityService.me(authorization);
    return this.automationService.create(me.spaceId, me.userId, body);
  }

  @Get()
  async list(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.automationService.list(me.spaceId, me.userId);
  }

  @Post(':id/pause')
  async pause(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.automationService.pause(me.spaceId, me.userId, id);
  }

  @Post(':id/resume')
  async resume(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.automationService.resume(me.spaceId, me.userId, id);
  }

  @Post(':id/run')
  async run(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body()
    body: { writeGroceryTodo?: boolean; approvalToken?: string },
  ) {
    const me = await this.identityService.me(authorization);
    return this.automationService.execute(me.spaceId, me.userId, id, body);
  }

  @Delete(':id')
  async remove(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.automationService.remove(me.spaceId, me.userId, id);
  }
}
