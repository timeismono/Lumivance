import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IdentityService } from '../identity/identity.service';
import type { AutonomyLevel } from './capability-gateway';
import { GatewayService } from './gateway.service';
import type { TaskKind } from './router';

class PrefsDto {
  @IsOptional()
  @IsString()
  primaryModel?: string;

  @IsOptional()
  @IsString()
  backupModel?: string;

  @IsOptional()
  @IsObject()
  weights?: Record<string, number>;

  @IsOptional()
  disabledModels?: string[];

  @IsOptional()
  budgetTokens?: number;
}

class AutonomyDto {
  @IsIn(['answer_only', 'suggest', 'approve_each', 'limited_preauth'])
  level!: AutonomyLevel;
}

class ApprovalDto {
  @IsString()
  capabilityId!: string;

  @IsObject()
  params!: Record<string, unknown>;
}

class ExecuteDto {
  @IsString()
  capabilityId!: string;

  @IsObject()
  params!: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  approvalToken?: string;
}

class DenyApprovalDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

@Controller('v1/gateway')
export class GatewayController {
  constructor(
    private readonly gatewayService: GatewayService,
    private readonly identityService: IdentityService,
  ) {}

  @Get('route')
  async route(
    @Headers('authorization') authorization: string | undefined,
    @Query('task') task: TaskKind = 'text',
  ) {
    const me = await this.identityService.me(authorization);
    return this.gatewayService.decideRoute(me.userId, task);
  }

  @Get('prefs')
  async getPrefs(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return {
      prefs: this.gatewayService.getPrefs(me.userId),
      autonomy: this.gatewayService.getAutonomy(me.userId),
    };
  }

  @Post('prefs')
  async setPrefs(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: PrefsDto,
  ) {
    const me = await this.identityService.me(authorization);
    return this.gatewayService.setPrefs(me.userId, body);
  }

  @Post('autonomy')
  async setAutonomy(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: AutonomyDto,
  ) {
    const me = await this.identityService.me(authorization);
    return { autonomy: this.gatewayService.setAutonomy(me.userId, body.level) };
  }

  @Get('capabilities')
  capabilities() {
    return { items: this.gatewayService.listCapabilities() };
  }

  @Post('approvals')
  async approve(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: ApprovalDto,
  ) {
    const me = await this.identityService.me(authorization);
    const issued = this.gatewayService.issueApproval(
      me.userId,
      me.spaceId,
      body.capabilityId,
      body.params,
    );
    if (!issued.ok) {
      throw new BadRequestException({
        code: 'APPROVAL_REJECTED',
        reason: issued.reason,
      });
    }
    return issued;
  }

  /** Approval Center: list pending / history for current identity. */
  @Get('approvals')
  async listApprovals(
    @Headers('authorization') authorization: string | undefined,
    @Query('status')
    status?: 'pending' | 'used' | 'revoked' | 'expired' | 'denied',
  ) {
    const me = await this.identityService.me(authorization);
    return {
      items: this.gatewayService.listApprovals(
        me.userId,
        me.spaceId,
        status ? { status } : undefined,
      ),
    };
  }

  @Get('approvals/:approvalId')
  async getApproval(
    @Headers('authorization') authorization: string | undefined,
    @Param('approvalId') approvalId: string,
  ) {
    const me = await this.identityService.me(authorization);
    const row = this.gatewayService.getApproval(
      me.userId,
      me.spaceId,
      approvalId,
    );
    if (!row) throw new NotFoundException({ code: 'APPROVAL_NOT_FOUND' });
    return row;
  }

  @Post('approvals/:approvalId/revoke')
  async revokeApproval(
    @Headers('authorization') authorization: string | undefined,
    @Param('approvalId') approvalId: string,
  ) {
    const me = await this.identityService.me(authorization);
    const ok = this.gatewayService.revokeApproval(me.userId, approvalId);
    if (!ok) throw new NotFoundException({ code: 'APPROVAL_NOT_FOUND' });
    return { ok: true };
  }

  @Post('approvals/:approvalId/deny')
  async denyApproval(
    @Headers('authorization') authorization: string | undefined,
    @Param('approvalId') approvalId: string,
    @Body() body: DenyApprovalDto,
  ) {
    const me = await this.identityService.me(authorization);
    return this.gatewayService.denyApproval(
      me.userId,
      approvalId,
      body.reason,
    );
  }

  @Post('execute')
  async execute(
    @Headers('authorization') authorization: string | undefined,
    @Headers('x-request-id') requestId: string | undefined,
    @Body() body: ExecuteDto,
  ) {
    const me = await this.identityService.me(authorization);
    const result = this.gatewayService.executeCapability({
      userId: me.userId,
      spaceId: me.spaceId,
      capabilityId: body.capabilityId,
      params: body.params,
      approvalToken: body.approvalToken,
      requestId,
    });
    if (!result.ok) {
      throw new BadRequestException({
        code: 'EXECUTE_REJECTED',
        reason: 'reason' in result ? result.reason : 'denied',
      });
    }
    return result;
  }

  @Get('todos')
  async todos(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return { items: this.gatewayService.listTodos(me.spaceId) };
  }

  @Get('schedules')
  async schedules(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return { items: this.gatewayService.listSchedules(me.spaceId) };
  }

  @Get('audit')
  async audit(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return { items: this.gatewayService.listAudit(me.userId) };
  }
}
