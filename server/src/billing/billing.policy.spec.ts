import {
  assertPaymentsDisabled,
  billingPolicy,
  currentEntitlement,
} from './billing.policy';

describe('billing policy (P29)', () => {
  it('keeps payments off and export free', () => {
    const p = billingPolicy();
    expect(p.paymentsEnabled).toBe(false);
    expect(p.sellUserData).toBe(false);
    expect(p.exportNeverPaywalled).toBe(true);
    expect(p.deleteNeverPaywalled).toBe(true);
  });

  it('defaults entitlement to free with sovereignty unlocked', () => {
    const e = currentEntitlement('u1');
    expect(e.plan).toBe('free');
    expect(e.exportUnlocked).toBe(true);
    expect(e.deleteUnlocked).toBe(true);
    expect(e.paymentsEnabled).toBe(false);
  });

  it('checkout remains disabled', () => {
    expect(assertPaymentsDisabled().paymentsEnabled).toBe(false);
  });
});
