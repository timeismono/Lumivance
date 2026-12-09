#!/usr/bin/env node
/**
 * P30 release gate. Does NOT publish to stores.
 * Exit 0 = GATE_READY (engineering). Public launch still needs user confirm.
 */
import { existsSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const checks = [];

function add(id, ok, detail) {
  checks.push({ id, ok, detail });
}

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

// Run security audit as child
const audit = spawnSync(process.execPath, [join(root, 'scripts/security-audit.mjs')], {
  encoding: 'utf8',
});
add(
  'security_audit',
  audit.status === 0,
  audit.status === 0 ? 'ok' : (audit.stdout || audit.stderr || 'failed').slice(0, 200),
);

const license = spawnSync(
  process.execPath,
  [join(root, 'scripts/license-inventory.mjs')],
  { encoding: 'utf8' },
);
add('license_inventory', license.status === 0, license.status === 0 ? 'ok' : 'failed');

// Source invariants
const billing = read('server/src/billing/billing.policy.ts');
add('payments_disabled', /paymentsEnabled:\s*false/.test(billing), 'billing.policy');
add('export_never_paywalled', /exportNeverPaywalled:\s*true/.test(billing), 'billing.policy');

const devGuard = read('server/src/dev/dev-guard.ts');
add(
  'dev_routes_gated',
  /NODE_ENV === 'production'/.test(devGuard) && /ENABLE_DEV_ROUTES/.test(devGuard),
  'dev-guard.ts',
);

const e4 = read('server/src/extensions/e4-boundary.ts');
add('e4_deferred', /E4_STATUS = 'DEFERRED'/.test(e4), 'e4-boundary');

const decisions = read('docs/product/PRODUCT-DECISIONS.md');
const pd10Open = /PD-10[\s\S]*?\|\s*OPEN\s*\|/.test(decisions);
const pd11Open = /PD-11[\s\S]*?\|\s*OPEN\s*\|/.test(decisions);
add('pd10_tracked', /PD-10/.test(decisions), pd10Open ? 'OPEN (blocks public)' : 'present');
add('pd11_tracked', /PD-11/.test(decisions), pd11Open ? 'OPEN (blocks public)' : 'present');

const goDoc = existsSync(join(root, 'docs/release/GO-NO-GO.md'));
add('go_nogo_doc', goDoc, 'docs/release/GO-NO-GO.md');

const failed = checks.filter((c) => !c.ok);
const gateReady = failed.length === 0;

// Public launch requires external confirmation file (optional, default absent)
const confirmPath = join(root, 'docs/release/USER-CONFIRM-LAUNCH.md');
const userConfirmed =
  existsSync(confirmPath) &&
  /CONFIRM_PUBLIC_LAUNCH:\s*YES/i.test(readFileSync(confirmPath, 'utf8'));

const publicLaunch =
  gateReady && userConfirmed && !pd10Open && !pd11Open ? 'GO_PUBLIC' : 'NO_GO_PUBLIC';

const result = {
  stage: 'P30',
  generatedAt: new Date().toISOString(),
  engineeringGate: gateReady ? 'GATE_READY' : 'GATE_FAILED',
  publicLaunch,
  blockersPublic: [
    ...(userConfirmed ? [] : ['user_confirm_missing']),
    ...(pd10Open ? ['PD-10_OPEN'] : []),
    ...(pd11Open ? ['PD-11_OPEN'] : []),
  ],
  checks,
  notes: [
    'Create docs/release/USER-CONFIRM-LAUNCH.md with CONFIRM_PUBLIC_LAUNCH: YES only after explicit user approval',
    'Do not treat GATE_READY as store publication',
  ],
};

console.log(JSON.stringify(result, null, 2));
process.exit(gateReady ? 0 : 1);
