import { ModelCenterService } from './model-center.service';
import * as vault from './credential-vault';

jest.mock('./ai.config', () => ({
  loadAiEnv: () => ({
    configured: true,
    baseUrl: 'https://example.invalid/v1',
    apiKey: 'test-key-not-real',
    defaultModel: 'MiniMax-M3.1-Flash',
    models: ['MiniMax-M3.1-Flash'],
  }),
}));

jest.mock('./credential-vault', () => {
  let selection: unknown = null;
  return {
    listProviders: () => [],
    listModels: () => [
      {
        id: 'm1', providerId: 'p1', modelId: 'user-model', enabled: true,
        role: 'none',
      },
    ],
    getProvider: (id: string) =>
      id === 'p1' ? { id: 'p1', kind: 'openai_compatible', enabled: true } : null,
    setModelRole: jest.fn(),
    getSelection: () => selection,
    setSelection: (
      userId: string, spaceId: string, providerId: string, modelId: string,
    ) => {
      selection = { userId, spaceId, providerId, modelId };
      return selection;
    },
  };
});

describe('tap-to-select route', () => {
  const svc = new ModelCenterService();

  it('selects a built-in registry model and persists it', () => {
    const route = svc.selectRoute('u1', 's1', 'system.env', 'GLM-5.3');
    expect(route).toMatchObject({
      ok: true, source: 'user_selected', model: 'GLM-5.3',
      providerId: 'system.env',
    });
    // Restart persistence: resolveRoute reads the stored selection.
    expect(svc.resolveRoute('u1', 's1')).toMatchObject({ model: 'GLM-5.3' });
  });

  it('rejects a system model outside the registry', () => {
    expect(() =>
      svc.selectRoute('u1', 's1', 'system.env', 'not-a-model'),
    ).toThrow();
    expect(svc.resolveRoute('u1', 's1')).toMatchObject({ model: 'GLM-5.3' });
  });

  it('selects a user model and marks it default', () => {
    const route = svc.selectRoute('u1', 's1', 'p1', 'user-model');
    expect(route).toMatchObject({
      ok: true, source: 'user_selected', model: 'user-model', providerId: 'p1',
    });
    expect(vault.setModelRole).toHaveBeenCalledWith('u1', 's1', 'm1', 'default');
  });

  it('rejects unknown user provider/model', () => {
    expect(() => svc.selectRoute('u1', 's1', 'nope', 'x')).toThrow();
    expect(() => svc.selectRoute('u1', 's1', 'p1', 'missing')).toThrow();
  });
});
