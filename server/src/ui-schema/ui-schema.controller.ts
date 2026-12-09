import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';
import { IdentityService } from '../identity/identity.service';
import { GatewayService } from '../ai/gateway.service';
import { validateUiPlan } from './validate';

@Controller('v1/ui')
export class UiSchemaController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly gatewayService: GatewayService,
  ) {}

  @Get('catalog')
  catalog() {
    return {
      schemaVersion: '0.1.0',
      components: [
        'TextBlock',
        'ImageBlock',
        'StatCard',
        'ListBlock',
        'TableBlock',
        'BudgetTable',
        'ItineraryBlock',
        'TimelineBlock',
        'FormBlock',
        'ButtonBlock',
        'TodoConfirmCard',
        'MapBlock',
      ],
      notes: [
        'MapBlock always downgrades until geo provider is connected',
        'Actions must go through capability gateway',
        'No HTML/JS execution',
      ],
    };
  }

  @Get('fixtures/weekend-budget')
  weekendBudget() {
    const file = join(
      process.cwd(),
      '..',
      'packages',
      'ui-schema',
      'fixtures',
      'weekend-budget.v0.1.json',
    );
    const plan = JSON.parse(readFileSync(file, 'utf8'));
    return validateUiPlan(plan);
  }

  @Post('validate')
  validate(@Body() body: unknown) {
    return validateUiPlan(body);
  }

  @Post('actions/execute')
  async execute(
    @Headers('authorization') authorization: string | undefined,
    @Headers('x-request-id') requestId: string | undefined,
    @Body()
    body: {
      capabilityId: string;
      params: Record<string, unknown>;
      approvalToken?: string;
    },
  ) {
    const me = await this.identityService.me(authorization);
    return this.gatewayService.executeCapability({
      userId: me.userId,
      spaceId: me.spaceId,
      capabilityId: body.capabilityId,
      params: body.params,
      approvalToken: body.approvalToken,
      requestId,
    });
  }
}
