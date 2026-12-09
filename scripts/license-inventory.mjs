#!/usr/bin/env node
/** P28 production dependency inventory from server/package-lock.json */
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lock = JSON.parse(
  readFileSync(join(root, 'server/package-lock.json'), 'utf8'),
);
const pkg = JSON.parse(
  readFileSync(join(root, 'server/package.json'), 'utf8'),
);

const prod = Object.keys(pkg.dependencies || {}).sort();
const rows = prod.map((name) => {
  const meta = lock.packages?.[`node_modules/${name}`] || {};
  return {
    name,
    version: meta.version || pkg.dependencies[name],
    license: meta.license || 'UNKNOWN',
  };
});

console.log(JSON.stringify({ generatedAt: new Date().toISOString(), dependencies: rows }, null, 2));
const unknown = rows.filter((r) => r.license === 'UNKNOWN');
if (unknown.length) {
  console.error('UNKNOWN_LICENSE', unknown.map((u) => u.name).join(','));
  process.exit(2);
}
console.log('LICENSE_INVENTORY_OK');
