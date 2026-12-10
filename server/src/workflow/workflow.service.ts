import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { GatewayService } from '../ai/gateway.service';
import * as store from './workflow.store';
import {
  WORKFLOW_LIMITS,
  type WorkflowDefinition,
  type WorkflowNode,
  type WorkflowRun,
} from './workflow.types';

function getPath(ctx: Record<string, unknown>, path: string) {
  const parts = path.split('.');
  let cur: unknown = ctx;
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur;
}

@Injectable()
export class WorkflowService {
  constructor(private readonly gatewayService: GatewayService) {}

  policy() {
    return {
      stage: 'Workflow Engine (U05-C)',
      nodeTypes: [
        'Trigger',
        'ModelRequest',
        'CapabilityCall',
        'Condition',
        'Transform',
        'Approval',
        'Delay',
        'Output',
      ],
      limits: WORKFLOW_LIMITS,
      notes: [
        'No arbitrary JS/Shell/SQL execution in workflows',
        'Sequential + limited condition branches only',
        'CapabilityCall goes through Capability Gateway',
        'Delay is cooperative (tick waits); not a background infinite loop',
      ],
    };
  }

  validateDefinition(nodes: WorkflowNode[], entryNodeId: string) {
    if (!nodes?.length) throw new BadRequestException({ code: 'EMPTY_NODES' });
    if (nodes.length > WORKFLOW_LIMITS.maxNodes) {
      throw new BadRequestException({ code: 'TOO_MANY_NODES' });
    }
    const ids = new Set(nodes.map((n) => n.id));
    if (ids.size !== nodes.length) {
      throw new BadRequestException({ code: 'DUPLICATE_NODE_ID' });
    }
    if (!ids.has(entryNodeId)) {
      throw new BadRequestException({ code: 'BAD_ENTRY' });
    }
    for (const n of nodes) {
      if (n.type === 'CapabilityCall') {
        if (!n.capabilityId) {
          throw new BadRequestException({ code: 'MISSING_CAPABILITY' });
        }
        if (!this.gatewayService.getCapability(n.capabilityId)) {
          throw new BadRequestException({
            code: 'UNKNOWN_CAPABILITY',
            capabilityId: n.capabilityId,
          });
        }
      }
      if (n.type === 'Delay' && (n.delayMs ?? 0) > WORKFLOW_LIMITS.maxDelayMs) {
        throw new BadRequestException({ code: 'DELAY_TOO_LONG' });
      }
      // Forbid code-like payloads
      const raw = JSON.stringify(n);
      if (/Function\(|eval\(|new Function|child_process|DROP TABLE/i.test(raw)) {
        throw new BadRequestException({ code: 'FORBIDDEN_CODE_PATTERN' });
      }
      for (const ref of [n.next, n.nextTrue, n.nextFalse]) {
        if (ref && !ids.has(ref)) {
          throw new BadRequestException({ code: 'DANGLING_EDGE', ref });
        }
      }
    }
    return true;
  }

  createDefinition(
    spaceId: string,
    userId: string,
    body: {
      title: string;
      nodes: WorkflowNode[];
      entryNodeId: string;
      version?: string;
      status?: 'draft' | 'active' | 'disabled';
    },
  ) {
    this.validateDefinition(body.nodes, body.entryNodeId);
    const now = new Date().toISOString();
    const def: WorkflowDefinition = {
      id: store.newId(),
      spaceId,
      userId,
      title: body.title.slice(0, 80),
      version: body.version ?? '1.0.0',
      nodes: body.nodes,
      entryNodeId: body.entryNodeId,
      status: body.status ?? 'active',
      createdAt: now,
      updatedAt: now,
    };
    return store.saveDefinition(def);
  }

  listDefinitions(spaceId: string, userId: string) {
    return { items: store.listDefinitions(spaceId, userId) };
  }

  getDefinition(spaceId: string, userId: string, id: string) {
    const def = store.getDefinition(spaceId, id);
    if (!def || def.userId !== userId) {
      throw new NotFoundException({ code: 'WORKFLOW_NOT_FOUND' });
    }
    return def;
  }

  startRun(spaceId: string, userId: string, workflowId: string) {
    const def = this.getDefinition(spaceId, userId, workflowId);
    if (def.status !== 'active') {
      throw new BadRequestException({ code: 'WORKFLOW_NOT_ACTIVE' });
    }
    const now = new Date().toISOString();
    const run: WorkflowRun = {
      id: store.newId(),
      workflowId: def.id,
      spaceId,
      userId,
      status: 'READY',
      cursor: def.entryNodeId,
      context: { triggerAt: now },
      history: [],
      approvalTokenNeeded: null,
      createdAt: now,
      updatedAt: now,
    };
    return store.saveRun(run);
  }

  listRuns(spaceId: string, userId: string) {
    return { items: store.listRuns(spaceId, userId) };
  }

  getRun(spaceId: string, userId: string, runId: string) {
    const run = store.getRun(spaceId, runId);
    if (!run || run.userId !== userId) {
      throw new NotFoundException({ code: 'RUN_NOT_FOUND' });
    }
    return run;
  }

  tick(
    spaceId: string,
    userId: string,
    runId: string,
    opts?: { approvalToken?: string },
  ) {
    const run = this.getRun(spaceId, userId, runId);
    if (['SUCCEEDED', 'FAILED', 'CANCELLED'].includes(run.status)) return run;

    const def = this.getDefinition(spaceId, userId, run.workflowId);
    run.status = 'RUNNING';

    let guard = 0;
    while (run.cursor && guard++ < WORKFLOW_LIMITS.maxNodes + 2) {
      const node = def.nodes.find((n) => n.id === run.cursor);
      if (!node) {
        run.status = 'FAILED';
        run.history.push({
          nodeId: run.cursor,
          at: new Date().toISOString(),
          ok: false,
          detail: 'missing_node',
        });
        break;
      }

      if (node.type === 'Trigger') {
        run.history.push({
          nodeId: node.id,
          at: new Date().toISOString(),
          ok: true,
          detail: 'triggered',
        });
        run.cursor = node.next ?? null;
        continue;
      }

      if (node.type === 'Delay') {
        const until = Number(run.context[`delayUntil:${node.id}`] ?? 0);
        const ms = Math.min(node.delayMs ?? 0, WORKFLOW_LIMITS.maxDelayMs);
        if (!until) {
          run.context[`delayUntil:${node.id}`] = Date.now() + ms;
          store.saveRun(run);
          // Cooperative: return; client/automation must tick again after delay
          return run;
        }
        if (Date.now() < until) {
          return store.saveRun(run);
        }
        run.history.push({
          nodeId: node.id,
          at: new Date().toISOString(),
          ok: true,
          detail: { delayedMs: ms },
        });
        run.cursor = node.next ?? null;
        continue;
      }

      if (node.type === 'Condition') {
        const path = node.condition?.path ?? '';
        const val = getPath(run.context, path);
        let pass = false;
        if (node.condition?.exists) pass = val !== undefined && val !== null;
        else pass = val === node.condition?.equals;
        run.history.push({
          nodeId: node.id,
          at: new Date().toISOString(),
          ok: true,
          detail: { pass, val },
        });
        run.cursor = (pass ? node.nextTrue : node.nextFalse) ?? node.next ?? null;
        continue;
      }

      if (node.type === 'Transform') {
        const mapped: Record<string, unknown> = {};
        for (const [to, from] of Object.entries(node.transform?.map ?? {})) {
          mapped[to] = getPath(run.context, from);
        }
        run.context = { ...run.context, ...mapped };
        run.history.push({
          nodeId: node.id,
          at: new Date().toISOString(),
          ok: true,
          detail: mapped,
        });
        run.cursor = node.next ?? null;
        continue;
      }

      if (node.type === 'ModelRequest') {
        // Stub: record intent only — real model calls stay in chat/agent budgets
        run.context.lastModelRequest = {
          prompt: String(node.params?.prompt ?? ''),
          at: new Date().toISOString(),
        };
        run.history.push({
          nodeId: node.id,
          at: new Date().toISOString(),
          ok: true,
          detail: 'model_request_recorded_not_executed_as_success',
        });
        run.cursor = node.next ?? null;
        continue;
      }

      if (node.type === 'Output') {
        const key = node.outputKey ?? 'output';
        run.context[key] = node.params
          ? { ...node.params }
          : {
              triggerAt: run.context.triggerAt,
              results: Object.keys(run.context).filter((k) =>
                k.startsWith('result:'),
              ),
            };
        run.history.push({
          nodeId: node.id,
          at: new Date().toISOString(),
          ok: true,
          detail: { key },
        });
        run.cursor = node.next ?? null;
        continue;
      }

      if (node.type === 'Approval' || node.type === 'CapabilityCall') {
        const capabilityId = node.capabilityId!;
        const params = { ...(node.params ?? {}) };
        const cap = this.gatewayService.getCapability(capabilityId);
        if (cap?.requiresApproval && !opts?.approvalToken) {
          // Try execute to confirm need, or preempt
          const probe = this.gatewayService.executeCapability({
            userId,
            spaceId,
            capabilityId,
            params,
          });
          if (!probe.ok && probe.reason === 'approval_required') {
            run.status = 'AWAITING_APPROVAL';
            run.approvalTokenNeeded = { capabilityId, params };
            run.history.push({
              nodeId: node.id,
              at: new Date().toISOString(),
              ok: false,
              detail: 'approval_required',
            });
            return store.saveRun(run);
          }
          if (!probe.ok) {
            run.status = 'FAILED';
            run.history.push({
              nodeId: node.id,
              at: new Date().toISOString(),
              ok: false,
              detail: probe.reason,
            });
            return store.saveRun(run);
          }
          run.context[`result:${node.id}`] =
            'result' in probe ? probe.result : probe;
          run.history.push({
            nodeId: node.id,
            at: new Date().toISOString(),
            ok: true,
            detail: run.context[`result:${node.id}`],
          });
          run.cursor = node.next ?? null;
          opts = undefined;
          continue;
        }

        const result = this.gatewayService.executeCapability({
          userId,
          spaceId,
          capabilityId,
          params,
          approvalToken: opts?.approvalToken,
        });
        if (!result.ok) {
          if (result.reason === 'approval_required') {
            run.status = 'AWAITING_APPROVAL';
            run.approvalTokenNeeded = { capabilityId, params };
            return store.saveRun(run);
          }
          run.status = 'FAILED';
          run.history.push({
            nodeId: node.id,
            at: new Date().toISOString(),
            ok: false,
            detail: result.reason,
          });
          return store.saveRun(run);
        }
        run.context[`result:${node.id}`] =
          'result' in result ? result.result : result;
        run.approvalTokenNeeded = null;
        run.history.push({
          nodeId: node.id,
          at: new Date().toISOString(),
          ok: true,
          detail: run.context[`result:${node.id}`],
        });
        run.cursor = node.next ?? null;
        opts = undefined;
        continue;
      }

      run.status = 'FAILED';
      run.history.push({
        nodeId: node.id,
        at: new Date().toISOString(),
        ok: false,
        detail: 'unsupported_node',
      });
      break;
    }

    if (!run.cursor && run.status === 'RUNNING') {
      run.status = 'SUCCEEDED';
    }
    return store.saveRun(run);
  }

  cancel(spaceId: string, userId: string, runId: string) {
    const run = this.getRun(spaceId, userId, runId);
    run.status = 'CANCELLED';
    return store.saveRun(run);
  }
}
