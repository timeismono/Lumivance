import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
export const errorCodes = JSON.parse(
  readFileSync(join(root, 'error-codes.json'), 'utf8'),
);

export function listErrorCodes() {
  return Object.keys(errorCodes);
}
