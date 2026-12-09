import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ModulesService } from '../modules/modules.service';
import { proposeFromRequirement } from './studio.propose';
import * as store from './studio.store';

@Injectable()
export class StudioService {
  constructor(private readonly modulesService: ModulesService) {}

  policy() {
    return {
      stage: 'Personal Studio α (P23)',
      publishAvailable: false,
      testInstallAvailable: true,
      notes: [
        'Requirement → validated candidate manifest only',
        'Install goes to test/isolated status (testOnly)',
        'Publish / rollback is P24 — do not advertise as shippable personal apps',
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

  /** Install candidate into Test runtime — not a production publish. */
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
      publishAvailable: false,
      note: 'Installed as testOnly — production publish requires P24',
    };
  }

  reject(spaceId: string, candidateId: string) {
    const row = store.setCandidateStatus(spaceId, candidateId, 'rejected');
    if (!row) throw new NotFoundException({ code: 'CANDIDATE_NOT_FOUND' });
    return { ok: true, status: row.status };
  }

  discard(spaceId: string, candidateId: string) {
    const row = store.setCandidateStatus(spaceId, candidateId, 'discarded');
    if (!row) throw new NotFoundException({ code: 'CANDIDATE_NOT_FOUND' });
    return { ok: true, status: row.status };
  }
}
