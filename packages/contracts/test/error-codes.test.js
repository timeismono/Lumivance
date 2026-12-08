import test from 'node:test';
import assert from 'node:assert/strict';
import { errorCodes, listErrorCodes } from '../index.js';

test('error codes include core authz entries', () => {
  const keys = listErrorCodes();
  assert.ok(keys.includes('AUTH_REQUIRED'));
  assert.ok(keys.includes('FORBIDDEN'));
  assert.equal(errorCodes.FORBIDDEN.http, 403);
});
