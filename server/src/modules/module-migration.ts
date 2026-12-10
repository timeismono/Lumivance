import type { ModuleManifest } from './module-schema.validate';

export type FieldChange =
  | { kind: 'add'; field: ModuleManifest['fields'][number] }
  | { kind: 'remove'; fieldId: string; risk: 'data_retained_orphaned' }
  | {
      kind: 'rename';
      from: string;
      to: string;
      risk: 'requires_data_rewrite';
    }
  | {
      kind: 'type_change';
      fieldId: string;
      from: string;
      to: string;
      risk: 'incompatible' | 'compatible_widen';
    }
  | {
      kind: 'required_change';
      fieldId: string;
      required: boolean;
      risk: 'may_fail_existing_rows';
    };

export type MigrationPlan = {
  moduleId: string;
  fromVersion: string;
  toVersion: string;
  changes: FieldChange[];
  destructive: boolean;
  canAutoApply: boolean;
  notes: string[];
};

const COMPATIBLE_WIDEN: Record<string, string[]> = {
  string: ['text'],
  number: ['money'],
  attachment: ['image_ref', 'file_ref'],
  enum: ['multi_enum', 'tags'],
};

export function planMigration(
  from: ModuleManifest,
  to: ModuleManifest,
): MigrationPlan {
  const changes: FieldChange[] = [];
  const fromMap = new Map(from.fields.map((f) => [f.id, f]));
  const toMap = new Map(to.fields.map((f) => [f.id, f]));

  for (const f of to.fields) {
    if (!fromMap.has(f.id)) {
      changes.push({ kind: 'add', field: f });
    }
  }
  for (const f of from.fields) {
    if (!toMap.has(f.id)) {
      changes.push({
        kind: 'remove',
        fieldId: f.id,
        risk: 'data_retained_orphaned',
      });
    }
  }
  for (const f of to.fields) {
    const prev = fromMap.get(f.id);
    if (!prev) continue;
    if (prev.type !== f.type) {
      const widen = COMPATIBLE_WIDEN[prev.type]?.includes(f.type);
      changes.push({
        kind: 'type_change',
        fieldId: f.id,
        from: prev.type,
        to: f.type,
        risk: widen ? 'compatible_widen' : 'incompatible',
      });
    }
    if (!!prev.required !== !!f.required) {
      changes.push({
        kind: 'required_change',
        fieldId: f.id,
        required: !!f.required,
        risk: 'may_fail_existing_rows',
      });
    }
  }

  const destructive = changes.some(
    (c) =>
      c.kind === 'remove' ||
      (c.kind === 'type_change' && c.risk === 'incompatible'),
  );
  const canAutoApply =
    !destructive &&
    !changes.some((c) => c.kind === 'required_change' && c.required);

  return {
    moduleId: to.id,
    fromVersion: from.version,
    toVersion: to.version,
    changes,
    destructive,
    canAutoApply,
    notes: [
      'Default: do not delete old record values on field remove (orphan retain)',
      'Incompatible type changes require explicit user confirm + remap',
      'Rollback must consider UI + data + capability version compatibility',
      'AI must not execute DDL; migration is logical JSON schema only',
    ],
  };
}

/** Apply non-destructive field adds conceptually — records keep old values. */
export function applyLogicalMigration(
  records: Array<{ values: Record<string, unknown> }>,
  plan: MigrationPlan,
): { migrated: number; skipped: number } {
  if (!plan.canAutoApply) {
    return { migrated: 0, skipped: records.length };
  }
  let migrated = 0;
  for (const r of records) {
    for (const c of plan.changes) {
      if (c.kind === 'add' && r.values[c.field.id] === undefined) {
        r.values[c.field.id] = null;
      }
    }
    migrated += 1;
  }
  return { migrated, skipped: 0 };
}
