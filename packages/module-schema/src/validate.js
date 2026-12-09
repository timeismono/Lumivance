const ALLOWED_FIELD_TYPES = new Set([
  'string',
  'number',
  'boolean',
  'date',
  'attachment',
  'enum',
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

export function validateModuleManifest(raw) {
  const issues = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, issues: [{ code: 'INVALID_MANIFEST' }], normalized: null };
  }
  const m = raw;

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
  if (typeof m.storageNamespace !== 'string' || !/^personal\.[a-z0-9_]+$/.test(m.storageNamespace)) {
    issues.push({ code: 'INVALID_NAMESPACE' });
  }
  if (typeof m.displayName !== 'string' || !m.displayName.trim()) {
    issues.push({ code: 'MISSING_DISPLAY_NAME' });
  }
  if (!Array.isArray(m.fields) || m.fields.length === 0) {
    issues.push({ code: 'MISSING_FIELDS' });
  } else if (m.fields.length > 40) {
    issues.push({ code: 'TOO_MANY_FIELDS' });
  }

  const fields = [];
  for (const f of m.fields ?? []) {
    if (!f || typeof f !== 'object') {
      issues.push({ code: 'INVALID_FIELD' });
      continue;
    }
    for (const key of Object.keys(f)) {
      if (FORBIDDEN_KEYS.has(key.toLowerCase())) {
        issues.push({ code: 'FORBIDDEN_CODE_FIELD', path: `fields.${f.id}.${key}` });
      }
    }
    if (!ALLOWED_FIELD_TYPES.has(f.type)) {
      issues.push({ code: 'UNKNOWN_FIELD_TYPE', path: f.id, message: String(f.type) });
      continue;
    }
    fields.push({
      id: String(f.id),
      type: f.type,
      required: !!f.required,
      unit: typeof f.unit === 'string' ? f.unit : undefined,
      enumValues: Array.isArray(f.enumValues) ? f.enumValues.map(String) : undefined,
    });
  }

  const actions = [];
  for (const a of m.actions ?? []) {
    if (!ALLOWED_ACTIONS.has(a)) {
      issues.push({ code: 'FORBIDDEN_ACTION', message: String(a) });
    } else {
      actions.push(a);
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

  const normalized = blocking
    ? null
    : {
        schemaVersion: '0.1.0',
        id: m.id,
        version: String(m.version ?? '0.0.1'),
        displayName: String(m.displayName).trim().slice(0, 80),
        coreCompat: m.coreCompat ? String(m.coreCompat) : undefined,
        fields,
        actions,
        views: Array.isArray(m.views) ? m.views : [],
        permissions: Array.isArray(m.permissions) ? m.permissions : [],
        storageNamespace: m.storageNamespace,
        testOnly: !!m.testOnly,
      };

  return { ok: !blocking, issues, normalized };
}
