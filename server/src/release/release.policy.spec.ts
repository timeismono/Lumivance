import { releasePolicy } from './release.policy';

describe('release policy (P30)', () => {
  it('defaults public launch to blocked and requires confirm', () => {
    const p = releasePolicy();
    expect(p.publicLaunchDefault).toBe('NO_GO_PUBLIC');
    expect(p.requiresUserConfirm).toBe(true);
    expect(p.batches.find((b) => b.id === 2)?.allowedWithoutConfirm).toBe(false);
  });
});
