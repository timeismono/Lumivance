import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { IdentityService } from '../identity/identity.service';
import { GatewayService } from '../ai/gateway.service';
import { COMPONENT_REGISTRY, GenUiPlatform } from './registry';
import { validateGenUi, READ_SOURCES, GENUI_SCHEMA_VERSION } from './schema';
import { composeFromGoal, composeFromProposal } from './composer';

/** H03 Generative UI 2.0. Model composes; platform validates; gateway executes. */
@Controller('v1/genui')
export class GenUiController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly gatewayService: GatewayService,
  ) {}

  @Get('registry')
  registry() {
    return { schemaVersion: GENUI_SCHEMA_VERSION, components: COMPONENT_REGISTRY,
      notes: ['Unknown components downgrade safely', 'No arbitrary JS/HTML/SQL/Shell', 'Side effects only via Action Gateway + approval'] };
  }

  @Post('validate')
  validate(@Body() body: { document: unknown; platform?: GenUiPlatform }) {
    return validateGenUi(body?.document, body?.platform || 'android');
  }

  @Post('compose')
  async compose(@Headers('authorization') authorization: string | undefined,
    @Body() body: { goal?: string; features?: string[]; proposal?: any; platform?: GenUiPlatform }) {
    await this.identityService.me(authorization);
    const platform = body?.platform || 'android';
    return body?.proposal
      ? composeFromProposal(body.proposal, platform)
      : composeFromGoal(String(body?.goal || ''), Array.isArray(body?.features) ? body.features.map(String).slice(0, 20) : [], platform);
  }

  /** Resolve a read-only data binding in the caller's own space (isolation). */
  @Post('bind')
  async bind(@Headers('authorization') authorization: string | undefined,
    @Headers('x-request-id') requestId: string | undefined,
    @Body() body: { source: string; params?: Record<string, unknown> }) {
    const me = await this.identityService.me(authorization);
    if (!READ_SOURCES.has(body?.source)) return { ok: false, state: 'unsupported', error: 'binding source not allowed' };
    return this.gatewayService.executeCapability({ userId: me.userId, spaceId: me.spaceId, capabilityId: body.source, params: body.params || {}, requestId });
  }

  /** Side-effect action: approval + idempotency enforced by Capability Gateway. */
  @Post('action')
  async action(@Headers('authorization') authorization: string | undefined,
    @Headers('x-request-id') requestId: string | undefined,
    @Body() body: { capabilityId: string; params: Record<string, unknown>; approvalToken?: string; idempotencyKey?: string }) {
    const me = await this.identityService.me(authorization);
    return this.gatewayService.executeCapability({ userId: me.userId, spaceId: me.spaceId, capabilityId: body.capabilityId, params: body.params || {}, approvalToken: body.approvalToken, requestId: body.idempotencyKey || requestId });
  }
}
