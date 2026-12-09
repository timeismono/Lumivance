import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { GatewayService } from '../ai/gateway.service';
import { ModulesService } from '../modules/modules.service';
import { proposeFromRequirement } from './studio.propose';
import * as store from './studio.store';

@Injectable()
export class StudioService {
  constructor(
    private readonly modulesService: ModulesService,
    private readonly gatewayService: GatewayService,
  ) {}

  policy() {
    return {
      stage: 'Personal Studio β (P24)',
      publishAvailable: true,
      testInstallAvailable: true,
      rollbackAvailable: true,
      notes: [
        'Requirement → Test install → approval → production publish',
        'Test records stay in env=test; prod writes use env=prod',
        'Rejecting publish leaves official core and prod data unchanged',
        'PD-09 unlocked for “可发布私人功能” after this gate',
      ],
    };
  }

  propose(spaceId: string, requirement: string) {
    const result = proposeFromRequirement(requirement);
    if (!result.ok || !result.candidate) {
      throw new BadRequestException({
        code: 'PROPOSAL_REJECTED',
        reason: result.reason,
        validation: result.validation,
        disclaimer: result.disclaimer,
      });
    }
    const saved = store.saveCandidate({
      spaceId,
      requirement: result.requirement,
      manifest: result.candidate,
    });
    return {
      ...result,
      candidateId: saved.id,
      status: saved.status,
      publishAvailable: true,
    };
  }

  list(spaceId: string) {
    return { items: store.listCandidates(spaceId) };
  }

  get(spaceId: string, id: string) {
    const row = store.getCandidate(spaceId, id);
    if (!row) throw new NotFoundException({ code: 'CANDIDATE_NOT_FOUND' });
    return row;
  }

  installTest(spaceId: string, candidateId: string) {
    const row = store.getCandidate(spaceId, candidateId);
    if (!row) throw new NotFoundException({ code: 'CANDIDATE_NOT_FOUND' });
    if (row.status === 'rejected' || row.status === 'discarded') {
      throw new BadRequestException({ code: 'CANDIDATE_NOT_INSTALLABLE' });
    }
    const installed = this.modulesService.install(spaceId, {
      ...row.manifest,
      testOnly: true,
    });
    store.setCandidateStatus(spaceId, candidateId, 'installed_test');
    return {
      installed,
      candidateId,
      publishAvailable: true,
      note: 'Test installed — write test records, then publish with approval',
    };
  }

  /**
   * Publish requires capability approval token for module.publish.
   * Official core unchanged on reject; test records remain isolated.
   */
  publish(
    spaceId: string,
    userId: string,
    candidateId: string,
    approvalToken: string | undefined,
    requestId?: string,
  ) {
    const row = store.getCandidate(spaceId, candidateId);
    if (!row) throw new NotFoundException({ code: 'CANDIDATE_NOT_FOUND' });
    if (row.status !== 'installed_test' && row.status !== 'proposed') {
      throw new BadRequestException({
        code: 'NOT_READY_TO_PUBLISH',
        status: row.status,
      });
    }
    // Ensure test install exists
    if (row.status === 'proposed') {
      this.installTest(spaceId, candidateId);
    }
    const moduleId = row.manifest.id;
    if (!approvalToken) {
      throw new UnauthorizedException({
        code: 'APPROVAL_REQUIRED',
        capabilityId: 'module.publish',
        params: { moduleId, candidateId },
      });
    }
    const gate = this.gatewayService.executeCapability({
      userId,
      spaceId,
      capabilityId: 'module.publish',
      params: { moduleId, candidateId },
      approvalToken,
      requestId,
    });
    if (!gate.ok) {
      throw new UnauthorizedException({
        code: 'APPROVAL_DENIED',
        reason: 'reason' in gate ? gate.reason : 'denied',
      });
    }
    const published = this.modulesService.publish(spaceId, moduleId);
    store.setCandidateStatus(spaceId, candidateId, 'published');
    return {
      ...published,
      candidateId,
      publishAvailable: true,
    };
  }

  rollback(
    spaceId: string,
    userId: string,
    moduleId: string,
    approvalToken: string | undefined,
    requestId?: string,
  ) {
    if (!approvalToken) {
      throw new UnauthorizedException({
        code: 'APPROVAL_REQUIRED',
        capabilityId: 'module.rollback',
        params: { moduleId },
      });
    }
    const gate = this.gatewayService.executeCapability({
      userId,
      spaceId,
      capabilityId: 'module.rollback',
      params: { moduleId },
      approvalToken,
      requestId,
    });
    if (!gate.ok) {
      throw new UnauthorizedException({
        code: 'APPROVAL_DENIED',
        reason: 'reason' in gate ? gate.reason : 'denied',
      });
    }
    const result = this.modulesService.rollback(spaceId, moduleId);
    const candidates = store.listCandidates(spaceId).filter(
      (c) => c.manifest.id === moduleId && c.status === 'published',
    );
    for (const c of candidates) {
      store.setCandidateStatus(spaceId, c.id, 'rolled_back');
    }
    return result;
  }

  reject(spaceId: string, candidateId: string) {
    const row = store.setCandidateStatus(spaceId, candidateId, 'rejected');
    if (!row) throw new NotFoundException({ code: 'CANDIDATE_NOT_FOUND' });
    return { ok: true, status: row.status, officialCoreUnchanged: true };
  }

  discard(spaceId: string, candidateId: string) {
    const row = store.setCandidateStatus(spaceId, candidateId, 'discarded');
    if (!row) throw new NotFoundException({ code: 'CANDIDATE_NOT_FOUND' });
    return { ok: true, status: row.status };
  }
}
