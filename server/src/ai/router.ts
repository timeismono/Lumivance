import type { ModelCapability } from './model-registry';

export type TaskKind = 'text' | 'image' | 'speech' | 'tool';

export type RoutePreferences = {
  primaryModel?: string;
  backupModel?: string;
  /** relative preference; 0 = disabled for preference (still may be used if forced primary) */
  weights?: Record<string, number>;
  /** hard disables */
  disabledModels?: string[];
  maxCostUnknownOk?: boolean;
  budgetTokens?: number;
};

export type RouteDecision = {
  ok: boolean;
  selectedModel?: string;
  backupModel?: string;
  reason: string;
  candidates: string[];
  rejected: Array<{ model: string; reason: string }>;
};

/**
 * Deterministic router order:
 * privacy/permission → modality → health → task/role → cost/latency → weights → backup
 */
export function routeModel(input: {
  task: TaskKind;
  registry: ModelCapability[];
  prefs?: RoutePreferences;
  estimatedTokens?: number;
}): RouteDecision {
  const prefs = input.prefs ?? {};
  const rejected: RouteDecision['rejected'] = [];
  const disabled = new Set(prefs.disabledModels ?? []);

  let pool = [...input.registry];

  // 1) hard disable
  pool = pool.filter((m) => {
    if (disabled.has(m.id) || (prefs.weights?.[m.id] ?? 1) === 0) {
      rejected.push({ model: m.id, reason: 'disabled_or_zero_weight' });
      return false;
    }
    return true;
  });

  // 2) modality
  pool = pool.filter((m) => {
    const ok =
      input.task === 'text'
        ? m.modalities.includes('text')
        : false; // image/speech not registered yet
    if (!ok) rejected.push({ model: m.id, reason: 'modality_mismatch' });
    return ok;
  });

  // 3) health / verified preference (failed last, disabled out)
  pool = pool.filter((m) => {
    if (m.status === 'disabled') {
      rejected.push({ model: m.id, reason: 'status_disabled' });
      return false;
    }
    if (m.status === 'failed') {
      rejected.push({ model: m.id, reason: 'status_failed' });
      return false;
    }
    return true;
  });

  // 4) budget
  if (
    typeof prefs.budgetTokens === 'number' &&
    typeof input.estimatedTokens === 'number' &&
    input.estimatedTokens > prefs.budgetTokens
  ) {
    return {
      ok: false,
      reason: 'budget_exhausted',
      candidates: pool.map((m) => m.id),
      rejected,
    };
  }

  // Prefer explicit primary if eligible
  if (prefs.primaryModel) {
    const primary = pool.find((m) => m.id === prefs.primaryModel);
    if (!primary) {
      rejected.push({
        model: prefs.primaryModel,
        reason: 'primary_not_eligible',
      });
    } else {
      const backup =
        prefs.backupModel &&
        pool.some((m) => m.id === prefs.backupModel) &&
        prefs.backupModel !== primary.id
          ? prefs.backupModel
          : pool.find((m) => m.id !== primary.id)?.id;
      return {
        ok: true,
        selectedModel: primary.id,
        backupModel: backup,
        reason: 'primary_preference',
        candidates: pool.map((m) => m.id),
        rejected,
      };
    }
  }

  if (pool.length === 0) {
    return {
      ok: false,
      reason: 'no_eligible_model',
      candidates: [],
      rejected,
    };
  }

  // 5) weights among remaining; verified > candidate
  pool.sort((a, b) => {
    const statusScore = (s: ModelCapability['status']) =>
      s === 'verified' ? 2 : s === 'candidate' ? 1 : 0;
    const wa = prefs.weights?.[a.id] ?? 1;
    const wb = prefs.weights?.[b.id] ?? 1;
    if (wb !== wa) return wb - wa;
    if (statusScore(b.status) !== statusScore(a.status)) {
      return statusScore(b.status) - statusScore(a.status);
    }
    return a.id.localeCompare(b.id);
  });

  const selected = pool[0].id;
  const backup =
    prefs.backupModel && pool.some((m) => m.id === prefs.backupModel)
      ? prefs.backupModel === selected
        ? pool[1]?.id
        : prefs.backupModel
      : pool[1]?.id;

  return {
    ok: true,
    selectedModel: selected,
    backupModel: backup,
    reason: 'weighted_rank',
    candidates: pool.map((m) => m.id),
    rejected,
  };
}
