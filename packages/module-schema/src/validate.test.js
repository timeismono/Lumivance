import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateModuleManifest } from './validate.js';

const root = dirname(fileURLToPath(import.meta.url));

test('fishing log example validates after schemaVersion', () => {
  const raw = JSON.parse(
    readFileSync(join(root, '../examples/fishing-log.manifest.v0.json'), 'utf8'),
  );
  const result = validateModuleManifest({ ...raw, schemaVersion: '0.1.0' });
  assert.equal(result.ok, true);
  assert.equal(result.normalized.id, 'personal.fishing_log');
});

test('rejects code/script fields and shell actions', () => {
  const bad = validateModuleManifest({
    schemaVersion: '0.1.0',
    id: 'personal.x',
    version: '0.0.1',
    displayName: 'X',
    fields: [{ id: 'a', type: 'string' }],
    actions: ['shell.exec'],
    storageNamespace: 'personal.x',
    script: 'alert(1)',
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.issues.some((i) => i.code === 'FORBIDDEN_CODE_FIELD'));
  assert.ok(bad.issues.some((i) => i.code === 'FORBIDDEN_ACTION'));
});
