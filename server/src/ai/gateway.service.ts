import { Injectable } from '@nestjs/common';
import {
  CapabilityGateway,
  type AutonomyLevel,
} from './capability-gateway';
import { routeModel, type RoutePreferences, type TaskKind } from './router';
import { AiService } from './ai.service';

@Injectable()
export class GatewayService {
  private readonly capabilities = new CapabilityGateway();
  private prefsByUser = new Map<string, RoutePreferences>();
  private autonomyByUser = new Map<string, AutonomyLevel>();

  constructor(private readonly aiService: AiService) {}

  getPrefs(userId: string): RoutePreferences {
    return (
      this.prefsByUser.get(userId) ?? {
        weights: { 'MiniMax-M3.1-Flash': 10 },
        maxCostUnknownOk: true,
      }
    );
  }

  setPrefs(userId: string, prefs: RoutePreferences) {
    this.prefsByUser.set(userId, prefs);
    return this.getPrefs(userId);
  }

  getAutonomy(userId: string): AutonomyLevel {
    return this.autonomyByUser.get(userId) ?? 'approve_each';
  }

  setAutonomy(userId: string, level: AutonomyLevel) {
    this.autonomyByUser.set(userId, level);
    return this.getAutonomy(userId);
  }

  decideRoute(userId: string, task: TaskKind, estimatedTokens?: number) {
    return routeModel({
      task,
      registry: this.aiService.listModels(),
      prefs: this.getPrefs(userId),
      estimatedTokens,
    });
  }

  listCapabilities() {
    return this.capabilities.listCapabilities();
  }

  issueApproval(
    userId: string,
    spaceId: string,
    capabilityId: string,
    params: Record<string, unknown>,
  ) {
    return this.capabilities.issueApproval({
      userId,
      spaceId,
      capabilityId,
      params,
    });
  }

  executeCapability(input: {
    userId: string;
    spaceId: string;
    capabilityId: string;
    params: Record<string, unknown>;
    approvalToken?: string;
    requestId?: string;
    autonomy?: AutonomyLevel;
    preauth?: {
      grantId: string;
      allowedCapabilities: string[];
      expiresAt: string;
      revoked?: boolean;
    };
  }) {
    return this.capabilities.execute({
      ...input,
      autonomy: input.autonomy ?? this.getAutonomy(input.userId),
    });
  }

  /** Expose gateway instance helpers for agent runtime. */
  getCapability(id: string) {
    return this.capabilities.getCapability(id);
  }

  listTodos(spaceId: string) {
    return this.capabilities.listTodos(spaceId);
  }

  listAudit(userId: string) {
    return this.capabilities.listAudit(userId);
  }

  listApprovals(
    userId: string,
    spaceId: string,
    filter?: { status?: 'pending' | 'used' | 'revoked' | 'expired' | 'denied' },
  ) {
    return this.capabilities.listApprovals(userId, spaceId, filter);
  }

  getApproval(userId: string, spaceId: string, approvalId: string) {
    return this.capabilities.getApproval(approvalId, userId, spaceId);
  }

  revokeApproval(userId: string, approvalId: string) {
    return this.capabilities.revokeApproval(approvalId, userId);
  }

  denyApproval(userId: string, approvalId: string, reason?: string) {
    return this.capabilities.denyApproval(approvalId, userId, reason);
  }

  listSchedules(spaceId: string) {
    return this.capabilities.listSchedules(spaceId);
  }
}
