import { Controller, Get, Headers, Post } from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import {
  assertPaymentsDisabled,
  billingPolicy,
  currentEntitlement,
} from './billing.policy';

@Controller('v1/billing')
export class BillingController {
  constructor(private readonly identityService: IdentityService) {}

  @Get('policy')
  policy() {
    return billingPolicy();
  }

  @Get('entitlement')
  async entitlement(@Headers('authorization') authorization?: string) {
    const me = await this.identityService.me(authorization);
    return currentEntitlement(me.userId);
  }

  /** Explicitly reject checkout attempts until authorized. */
  @Post('checkout')
  checkout() {
    const gate = assertPaymentsDisabled();
    return {
      ok: false as const,
      code: 'PAYMENTS_DISABLED',
      paymentsEnabled: gate.paymentsEnabled,
      message: 'Payments are not enabled in P29; no charge created',
    };
  }
}
