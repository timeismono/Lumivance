export function releasePolicy() {
  return {
    stage: 'P30 release gate',
    versionCandidate: '1.0.0-candidate',
    gitTagSuggestion: 'v1.0.0-candidate',
    publicLaunchDefault: 'NO_GO_PUBLIC',
    requiresUserConfirm: true,
    openDecisions: ['PD-10', 'PD-11'],
    batches: [
      { id: 0, name: 'internal_candidate', allowedWithoutConfirm: true },
      { id: 1, name: 'closed_trial', allowedWithoutConfirm: true },
      { id: 2, name: 'public_store', allowedWithoutConfirm: false },
      { id: 3, name: 'steady_ops', allowedWithoutConfirm: false },
    ],
    notes: [
      'Engineering GATE_READY ≠ published v1.0.0',
      'Run scripts/release-gate.mjs before any batch promotion',
      'Public store requires USER-CONFIRM-LAUNCH + closed PD-10/11',
    ],
  };
}
