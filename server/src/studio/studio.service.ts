import { designTool, manualTool } from './private-tool';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AiService } from '../ai/ai.service';
import { GatewayService } from '../ai/gateway.service';
import { ModulesService } from '../modules/modules.service';
import {
  studioProposeSystemPrompt,
  templateFallback,
  tryParseModelProposal,
} from './studio.propose-ai';
import { proposeFromRequirement } from './studio.propose';
import * as store from './studio.store';

@Injectable()
export class StudioService {
  constructor(
    private readonly modulesService: ModulesService,
    private readonly gatewayService: GatewayService,
    private readonly aiService: AiService,
  ) {}

  policy() {
    return {
      stage: 'Lumi Studio Engine (U05-E)',
      publishAvailable: true,
      testInstallAvailable: true,
      rollbackAvailable: true,
      aiPropose: this.aiService.isConfigured(),
      notes: [
        'NL → real model structured candidate (preferred) OR labeled template_fallback',
        'Server Schema validation required before preview/install',
        'Preview/test env isolated from prod records',
        'User confirm required before formal module version changes',
        'Rejecting publish leaves official core and prod data unchanged',
      ],
    };
  }

  propose(spaceId: string, requirement: string, proposal?: any) {
    // Sync path: deterministic template (explicitly labeled). Prefer proposeAi.
    const result = proposeFromRequirement(requirement, proposal);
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
      generationSource: 'template' as const,
      note: 'Sync template path — use POST /v1/studio/propose-ai for model invent',
    };
  }

  async proposeAi(spaceId: string, requirement: string, model?: string) {
    const text = requirement.trim();
    if (text.length < 2) {
      throw new BadRequestException({ code: 'EMPTY_REQUIREMENT' });
    }

    if (text.startsWith('【手动建表】')) {
      const design=manualTool(text.slice('【手动建表】'.length));
      const saved=store.saveCandidate({spaceId,requirement:text,manifest:design.candidate});
      return {ok:true,...design,candidateId:saved.id};
    }
    if (text.startsWith('【私人工具】')) {
      const design=await designTool(this.aiService,text.slice('【私人工具】'.length));
      if ("question" in design) return {ok:true,...design};
      const saved=store.saveCandidate({spaceId,requirement:text,manifest:design.candidate});
      return {ok:true,...design,candidateId:saved.id};
    }
    let result = templateFallback(text);
    if (this.aiService.isConfigured()) {
      try {
        const chat = await this.aiService.chat(
          [
            { role: 'system', content: studioProposeSystemPrompt() },
            { role: 'user', content: text.slice(0, 2000) },
          ],
          model,
          { maxTokens: 1200 },
        );
        const parsed = tryParseModelProposal(
          text,
          chat.content,
          chat.model || model,
        );
        if (parsed?.ok && parsed.candidate) {
          result = parsed;
        } else {
          result = {
            ...templateFallback(text),
            meta: {
              generationSource: 'template_fallback',
              model: chat.model || model,
              rawPreview: chat.content.slice(0, 400),
            },
          };
        }
      } catch {
        result = templateFallback(text);
      }
    }

    if (!result.ok || !result.candidate) {
      throw new BadRequestException({
        code: 'PROPOSAL_REJECTED',
        reason: result.reason,
        validation: result.validation,
        disclaimer: result.disclaimer,
        generationSource: result.meta.generationSource,
      });
    }

    const saved = store.saveCandidate({
      spaceId,
      requirement: result.requirement,
      manifest: result.candidate,
    });
    return {
      ok: result.ok,
      requirement: result.requirement,
      candidate: result.candidate,
      validation: result.validation,
      disclaimer: result.disclaimer,
      candidateId: saved.id,
      status: saved.status,
      publishAvailable: true,
      generationSource: result.meta.generationSource,
      model: result.meta.model,
      rawPreview: result.meta.rawPreview,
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
    // Seed check-in days once (prod env); re-publish keeps existing check-ins.
    let seededRecords = 0;
    const plan = (row.manifest.views ?? []).find(
      (v: any) => v?.type === 'checkin_plan',
    ) as { days?: Array<{ day: number; title: string; task: string }> } | undefined;
    if (plan?.days?.length) {
      const existing = this.modulesService.listRecords(spaceId, moduleId, 'prod');
      if (existing.items.length === 0) {
        for (const d of plan.days) {
          this.modulesService.createRecord(spaceId, moduleId, {
            day: d.day,
            task: `${d.title}：${d.task}`,
            done: false,
          });
          seededRecords += 1;
        }
      }
    }
    return {
      ...published,
      candidateId,
      seededRecords,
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
