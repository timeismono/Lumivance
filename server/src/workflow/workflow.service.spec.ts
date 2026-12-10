import { WorkflowService } from './workflow.service';
import { GatewayService } from '../ai/gateway.service';
import { AiService } from '../ai/ai.service';
import { __resetForTests } from './workflow.store';
import { __resetForTests as resetLife } from '../life/life.store';

describe('WorkflowService', () => {
  const gateway = new GatewayService({
    listModels: () => [],
  } as unknown as AiService);
  const wf = new WorkflowService(gateway);

  beforeEach(() => {
    __resetForTests();
    resetLife();
  });

  it('rejects code-like payloads and unknown capabilities', () => {
    expect(() =>
      wf.createDefinition('sp', 'u1', {
        title: 'bad',
        entryNodeId: 'a',
        nodes: [
          {
            id: 'a',
            type: 'CapabilityCall',
            capabilityId: 'shell.exec',
            params: {},
          },
        ],
      }),
    ).toThrow();
  });

  it('runs sequential read-only workflow to SUCCEEDED', () => {
    const def = wf.createDefinition('sp', 'u1', {
      title: 'life brief flow',
      entryNodeId: 't',
      nodes: [
        { id: 't', type: 'Trigger', next: 'q' },
        {
          id: 'q',
          type: 'CapabilityCall',
          capabilityId: 'life.records.query',
          params: {},
          next: 'o',
        },
        { id: 'o', type: 'Output', outputKey: 'brief', next: null },
      ],
    });
    const run = wf.startRun('sp', 'u1', def.id);
    const done = wf.tick('sp', 'u1', run.id);
    expect(done.status).toBe('SUCCEEDED');
    expect(done.history.length).toBeGreaterThanOrEqual(3);
  });
});
