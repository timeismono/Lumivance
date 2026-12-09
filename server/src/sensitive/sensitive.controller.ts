import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { GatewayService } from '../ai/gateway.service';
import { SensitiveService } from './sensitive.service';

@Controller('v1/sensitive')
export class SensitiveController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly sensitiveService: SensitiveService,
    private readonly gatewayService: GatewayService,
  ) {}

  @Get('policy')
  policy() {
    return this.sensitiveService.policy();
  }

  @Get('finance/expenses')
  async listExpenses(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.sensitiveService.listExpenses(me.spaceId);
  }

  @Post('finance/expenses')
  async createExpense(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      amountCents: number;
      currency?: string;
      category: string;
      note?: string | null;
      spentAt?: string;
    },
  ) {
    const me = await this.identityService.me(authorization);
    return this.sensitiveService.createExpense(me.spaceId, body);
  }

  /** Sensitive delete — requires approvalToken via gateway capability. */
  @Delete('finance/expenses/:id')
  async deleteExpense(
    @Headers('authorization') authorization: string | undefined,
    @Headers('x-request-id') requestId: string | undefined,
    @Param('id') id: string,
    @Query('approvalToken') approvalToken: string | undefined,
  ) {
    const me = await this.identityService.me(authorization);
    if (!approvalToken) {
      throw new UnauthorizedException({
        code: 'APPROVAL_REQUIRED',
        capabilityId: 'finance.expense.delete',
      });
    }
    const gate = this.gatewayService.executeCapability({
      userId: me.userId,
      spaceId: me.spaceId,
      capabilityId: 'finance.expense.delete',
      params: { expenseId: id },
      approvalToken,
      requestId,
    });
    if (!gate.ok) {
      throw new UnauthorizedException({
        code: 'APPROVAL_DENIED',
        reason: 'reason' in gate ? gate.reason : 'denied',
      });
    }
    return this.sensitiveService.deleteExpense(me.spaceId, id);
  }

  @Get('health/metrics')
  async listHealth(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return this.sensitiveService.listHealth(me.spaceId);
  }

  @Post('health/metrics')
  async createHealth(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      kind: 'weight_kg' | 'steps' | 'sleep_hours' | 'note';
      value?: number | null;
      note?: string | null;
      recordedAt?: string;
    },
  ) {
    const me = await this.identityService.me(authorization);
    return this.sensitiveService.createHealth(me.spaceId, body);
  }

  @Delete('health/metrics/:id')
  async deleteHealth(
    @Headers('authorization') authorization: string | undefined,
    @Headers('x-request-id') requestId: string | undefined,
    @Param('id') id: string,
    @Query('approvalToken') approvalToken: string | undefined,
  ) {
    const me = await this.identityService.me(authorization);
    if (!approvalToken) {
      throw new UnauthorizedException({
        code: 'APPROVAL_REQUIRED',
        capabilityId: 'health.metric.delete',
      });
    }
    const gate = this.gatewayService.executeCapability({
      userId: me.userId,
      spaceId: me.spaceId,
      capabilityId: 'health.metric.delete',
      params: { metricId: id },
      approvalToken,
      requestId,
    });
    if (!gate.ok) {
      throw new UnauthorizedException({
        code: 'APPROVAL_DENIED',
        reason: 'reason' in gate ? gate.reason : 'denied',
      });
    }
    return this.sensitiveService.deleteHealth(me.spaceId, id);
  }
}
