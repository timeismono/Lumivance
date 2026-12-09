export type PlanId = 'free' | 'personal_plus' | 'family' | 'creator';

export type Entitlement = {
  plan: PlanId;
  paymentsEnabled: false;
  exportUnlocked: true;
  deleteUnlocked: true;
  features: {
    localLife: true;
    assistant: true;
    memoryOptIn: true;
    personalStudio: true;
    limitedPreauth: true;
    paidQuota: false;
  };
};

/** P29: commercialization ready, billing wiring forbidden until authorized. */
export function billingPolicy() {
  return {
    stage: 'P29 distribution candidate',
    paymentsEnabled: false as const,
    sellUserData: false as const,
    exportNeverPaywalled: true as const,
    deleteNeverPaywalled: true as const,
    plans: [
      {
        id: 'free' as PlanId,
        title: 'Free',
        price: null,
        notes: 'Default. Full local daily loop + sovereignty.',
      },
      {
        id: 'personal_plus' as PlanId,
        title: 'Personal+',
        price: null,
        notes: 'Candidate only — no checkout',
      },
      {
        id: 'family' as PlanId,
        title: 'Family',
        price: null,
        notes: 'Deferred with PD-04 true sharing',
      },
      {
        id: 'creator' as PlanId,
        title: 'Creator',
        price: null,
        notes: 'Candidate only — no checkout',
      },
    ],
    notes: [
      'No IAP / WeChat Pay / Alipay / Stripe wired in this build',
      'Enabling payments requires explicit product authorization + PD-11',
    ],
  };
}

export function currentEntitlement(_userId?: string): Entitlement {
  return {
    plan: 'free',
    paymentsEnabled: false,
    exportUnlocked: true,
    deleteUnlocked: true,
    features: {
      localLife: true,
      assistant: true,
      memoryOptIn: true,
      personalStudio: true,
      limitedPreauth: true,
      paidQuota: false,
    },
  };
}

export function assertPaymentsDisabled() {
  return { ok: true as const, paymentsEnabled: false as const };
}
