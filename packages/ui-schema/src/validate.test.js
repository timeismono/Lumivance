import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateUiPlan } from './validate.js';

const root = dirname(fileURLToPath(import.meta.url));
const fixtures = join(root, '../fixtures');

function load(name) {
  return JSON.parse(readFileSync(join(fixtures, name), 'utf8'));
}

test('weekend budget fixture validates', () => {
  const result = validateUiPlan(load('weekend-budget.v0.1.json'));
  assert.equal(result.ok, true);
  assert.ok(result.normalized.components.length >= 3);
});

test('unknown component downgrades', () => {
  const result = validateUiPlan(load('unknown-component.json'));
  assert.equal(result.ok, true);
  assert.ok(result.issues.some((i) => i.code === 'UNKNOWN_TYPE'));
  assert.equal(result.normalized.components[0].type, 'TextBlock');
});

test('rejects deep schema', () => {
  const result = validateUiPlan(load('too-deep.json'));
  assert.equal(result.ok, false);
  assert.ok(result.issues.some((i) => i.code === 'TOO_DEEP'));
});

test('rejects forbidden action', () => {
  const result = validateUiPlan(load('forbidden-action.json'));
  assert.equal(result.ok, false);
  assert.ok(result.issues.some((i) => i.code === 'FORBIDDEN_ACTION'));
});

test('map downgrades to text', () => {
  const result = validateUiPlan(load('map-fallback.json'));
  assert.ok(result.issues.some((i) => i.code === 'MAP_UNAVAILABLE'));
  assert.equal(result.normalized.components[0].type, 'TextBlock');
});
