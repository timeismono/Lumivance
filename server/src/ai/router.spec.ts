import { buildInitialRegistry } from './model-registry';
import { routeModel } from './router';

describe('routeModel', () => {
  const registry = buildInitialRegistry().map((m) =>
    m.id === 'MiniMax-M3.1-Flash' ? { ...m, status: 'verified' as const } : m,
  );

  it('selects weighted verified model', () => {
    const decision = routeModel({
      task: 'text',
      registry,
      prefs: { weights: { 'MiniMax-M3.1-Flash': 10, 'GLM-5.4': 1 } },
    });
    expect(decision.ok).toBe(true);
    expect(decision.selectedModel).toBe('MiniMax-M3.1-Flash');
  });

  it('rejects disabled and zero-weight models', () => {
    const decision = routeModel({
      task: 'text',
      registry,
      prefs: {
        disabledModels: ['MiniMax-M3.1-Flash'],
        weights: { 'GLM-5.4': 0 },
        primaryModel: 'MiniMax-M4',
      },
    });
    expect(decision.ok).toBe(true);
    expect(decision.selectedModel).toBe('MiniMax-M4');
  });

  it('fails closed on image task with text-only registry', () => {
    const decision = routeModel({ task: 'image', registry });
    expect(decision.ok).toBe(false);
    expect(decision.reason).toBe('no_eligible_model');
  });

  it('fails on budget exhaustion', () => {
    const decision = routeModel({
      task: 'text',
      registry,
      estimatedTokens: 9000,
      prefs: { budgetTokens: 100 },
    });
    expect(decision.ok).toBe(false);
    expect(decision.reason).toBe('budget_exhausted');
  });
});
