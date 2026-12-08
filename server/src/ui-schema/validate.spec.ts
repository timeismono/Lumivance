import { validateUiPlan } from './validate';

describe('validateUiPlan', () => {
  it('accepts weekend budget style plan with 3+ component types', () => {
    const result = validateUiPlan({
      schemaVersion: '0.1.0',
      components: [
        { id: 't', type: 'TextBlock', props: { text: 'hi' } },
        {
          id: 'b',
          type: 'BudgetTable',
          source: 'estimate',
          props: { rows: [], totalEstimate: 1 },
        },
        {
          id: 'btn',
          type: 'ButtonBlock',
          props: { label: 'ok' },
          action: {
            actionId: 'todo.create',
            capabilityId: 'todo.create',
            params: { title: 'x' },
            requiresApproval: true,
          },
        },
      ],
    });
    expect(result.ok).toBe(true);
  });

  it('blocks forbidden actions and deep trees', () => {
    const deep = validateUiPlan({
      schemaVersion: '0.1.0',
      components: [
        {
          id: '1',
          type: 'ListBlock',
          props: {},
          children: [
            {
              id: '2',
              type: 'ListBlock',
              props: {},
              children: [
                {
                  id: '3',
                  type: 'ListBlock',
                  props: {},
                  children: [
                    {
                      id: '4',
                      type: 'ListBlock',
                      props: {},
                      children: [
                        { id: '5', type: 'TextBlock', props: { text: 'x' } },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
    expect(deep.ok).toBe(false);

    const forbidden = validateUiPlan({
      schemaVersion: '0.1.0',
      components: [
        {
          id: 'b',
          type: 'ButtonBlock',
          props: { label: 'x' },
          action: { actionId: 'shell.exec', capabilityId: 'shell.exec' },
        },
      ],
    });
    expect(forbidden.ok).toBe(false);
  });
});
