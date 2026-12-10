import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
} from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { WorkflowService } from './workflow.service';
import type { WorkflowNode } from './workflow.types';

@Controller('v1/workflow')
export class WorkflowController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly workflowService: WorkflowService,
  ) {}

  @Get('policy')
  policy() {
    return this.workflowService.policy();
  }

  @Post('definitions')
  async create(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      title: string;
      nodes: WorkflowNode[];
      entryNodeId: string;
      version?: string;
      status?: 'draft' | 'active' | 'disabled';
    },
  ) {
    const me = await this.identityService.me(authorization);
    return this.workflowService.createDefinition(me.spaceId, me.userId, body);
  }

  @Get('definitions')
  async list(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.workflowService.listDefinitions(me.spaceId, me.userId);
  }

  @Get('definitions/:id')
  async get(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.workflowService.getDefinition(me.spaceId, me.userId, id);
  }

  @Post('definitions/:id/runs')
  async start(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.workflowService.startRun(me.spaceId, me.userId, id);
  }

  @Get('runs')
  async listRuns(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.workflowService.listRuns(me.spaceId, me.userId);
  }

  @Get('runs/:id')
  async getRun(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.workflowService.getRun(me.spaceId, me.userId, id);
  }

  @Post('runs/:id/tick')
  async tick(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() body: { approvalToken?: string },
  ) {
    const me = await this.identityService.me(authorization);
    return this.workflowService.tick(me.spaceId, me.userId, id, body);
  }

  @Post('runs/:id/cancel')
  async cancel(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
  ) {
    const me = await this.identityService.me(authorization);
    return this.workflowService.cancel(me.spaceId, me.userId, id);
  }
}
