const ALLOWED_FIELD_TYPES = new Set([
  'string',
  'text',
  'number',
  'money',
  'boolean',
  'date',
  'time',
  'attachment',
  'enum',
  'multi_enum',
  'tags',
  'image_ref',
  'file_ref',
  'relation',
  'computed',
]);

const ALLOWED_ACTIONS = new Set([
  'record.create',
  'record.update',
  'record.delete',
  'record.list',
  'stats.rank',
]);

const FORBIDDEN_KEYS = new Set([
  'script',
  'scripts',
  'code',
  'js',
  'javascript',
  'expression',
  'eval',
  'wasm',
]);

export type ModuleManifest = {
  schemaVersion: string;
  id: string;
  version: string;
  displayName: string;
  coreCompat?: string;
  fields: Array<{
    id: string;
    type: string;
    label?: string;
    required?: boolean;
    unit?: string;
    enumValues?: string[];
  }>;
  actions: string[];
  views?: unknown[];
  permissions?: unknown[];
  storageNamespace: string;
  testOnly?: boolean;
};

export function validateModuleManifest(raw: unknown) {
  const issues: Array<{ code: string; path?: string; message?: string }> = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false as const, issues: [{ code: 'INVALID_MANIFEST' }], normalized: null };
  }
  const m = raw as Record<string, unknown>;

  for (const key of Object.keys(m)) {
    if (FORBIDDEN_KEYS.has(key.toLowerCase())) {
      issues.push({ code: 'FORBIDDEN_CODE_FIELD', path: key });
    }
  }

  if (m.schemaVersion !== '0.1.0') {
    issues.push({ code: 'UNSUPPORTED_VERSION', message: String(m.schemaVersion) });
  }
  if (typeof m.id !== 'string' || !/^personal\.[a-z0-9_]+$/.test(m.id)) {
    issues.push({ code: 'INVALID_ID' });
  }
  if (
    typeof m.storageNamespace !== 'string' ||
    !/^personal\.[a-z0-9_]+$/.test(m.storageNamespace)
  ) {
    issues.push({ code: 'INVALID_NAMESPACE' });
  }
  if (typeof m.displayName !== 'string' || !m.displayName.trim()) {
    issues.push({ code: 'MISSING_DISPLAY_NAME' });
  }

  const fieldArr = Array.isArray(m.fields) ? m.fields : null;
  if (!fieldArr || fieldArr.length === 0) issues.push({ code: 'MISSING_FIELDS' });
  if (fieldArr && fieldArr.length > 40) issues.push({ code: 'TOO_MANY_FIELDS' });

  const fields: ModuleManifest['fields'] = [];
  for (const f of fieldArr ?? []) {
    if (!f || typeof f !== 'object') continue;
    const field = f as Record<string, unknown>;
    for (const key of Object.keys(field)) {
      if (FORBIDDEN_KEYS.has(key.toLowerCase())) {
        issues.push({
          code: 'FORBIDDEN_CODE_FIELD',
          path: `fields.${String(field.id)}.${key}`,
        });
      }
    }
    if (!ALLOWED_FIELD_TYPES.has(String(field.type))) {
      issues.push({
        code: 'UNKNOWN_FIELD_TYPE',
        path: String(field.id),
        message: String(field.type),
      });
      continue;
    }
    fields.push({
      label: typeof field.label === "string" ? field.label.slice(0,28) : undefined,
      id: String(field.id),
      type: String(field.type),
      required: !!field.required,
      unit: typeof field.unit === 'string' ? field.unit : undefined,
      enumValues: Array.isArray(field.enumValues)
        ? field.enumValues.map(String)
        : undefined,
    });
  }

  const actions: string[] = [];
  for (const a of (Array.isArray(m.actions) ? m.actions : []) as unknown[]) {
    if (!ALLOWED_ACTIONS.has(String(a))) {
      issues.push({ code: 'FORBIDDEN_ACTION', message: String(a) });
    } else {
      actions.push(String(a));
    }
  }

  const blocking = issues.some((i) =>
    [
      'INVALID_MANIFEST',
      'FORBIDDEN_CODE_FIELD',
      'UNSUPPORTED_VERSION',
      'INVALID_ID',
      'INVALID_NAMESPACE',
      'MISSING_FIELDS',
      'TOO_MANY_FIELDS',
      'FORBIDDEN_ACTION',
      'MISSING_DISPLAY_NAME',
    ].includes(i.code),
  );

  if (blocking) return { ok: false as const, issues, normalized: null };

  const normalized: ModuleManifest = {
    schemaVersion: '0.1.0',
    id: String(m.id),
    version: String(m.version ?? '0.0.1'),
    displayName: String(m.displayName).trim().slice(0, 80),
    coreCompat: m.coreCompat ? String(m.coreCompat) : undefined,
    fields,
    actions,
    views: Array.isArray(m.views) ? m.views : [],
    permissions: Array.isArray(m.permissions) ? m.permissions : [],
    storageNamespace: String(m.storageNamespace),
    testOnly: !!m.testOnly,
  };
  return { ok: true as const, issues, normalized };
}
