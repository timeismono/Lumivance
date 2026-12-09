/**
 * I03 Identity Center / sessions / migration E2E (no mock success).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const base = (process.argv[2] || 'http://127.0.0.1:3000').replace(/\/$/, '');
const logDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'docs',
  'ui3',
  'evidence',
  'i03',
);
fs.mkdirSync(logDir, { recursive: true });
const lines = [];
const L = (m) => {
  const row = `[${new Date().toISOString()}] ${m}`;
  console.log(row);
  lines.push(row);
};

async function req(method, p, { body, token } = {}) {
  const res = await fetch(base + p, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'User-Agent': 'LumivanceI03E2E/1.0',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json, text };
}

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERT ' + msg);
}

async function otpRegister(email) {
  const mailDir = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '..',
    'server',
    '.local',
    'mail',
  );
  const t0 = Date.now();
  const r = await req('POST', '/v1/identity/otp/request', {
    body: { email, purpose: 'login' },
  });
  assert(r.status < 300, 'otp request');
  let mf = null;
  for (let i = 0; i < 30; i++) {
    const files = fs
      .readdirSync(mailDir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => ({ f, t: fs.statSync(path.join(mailDir, f)).mtimeMs }))
      .filter((x) => x.t >= t0 - 50)
      .sort((a, b) => b.t - a.t);
    if (files[0]) {
      mf = path.join(mailDir, files[0].f);
      break;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  assert(mf, 'mail');
  const code = JSON.parse(fs.readFileSync(mf, 'utf8')).text.match(/(\d{6})/)[1];
  const v = await req('POST', '/v1/identity/otp/verify', {
    body: { challengeId: r.json.challengeId, code, consentAccepted: true },
  });
  assert(v.status < 300, 'verify ' + v.text);
  return v.json;
}

async function main() {
  L(`I03 E2E base=${base}`);
  const caps = await req('GET', '/v1/identity/capabilities');
  assert(caps.json.identityCenter === true, 'identityCenter');
  assert(caps.json.sessionManagement === true, 'sessionManagement');
  assert(caps.json.guestMigration === true, 'guestMigration');
  assert(caps.json.paymentsEnabled === false, 'payments');
  assert(caps.json.publicEmailDelivery === false, 'public email blocked');
  L('capabilities ok');

  // Guest with data
  const guest = await req('POST', '/v1/identity/guest');
  assert(guest.status < 300, 'guest');
  const gTok = guest.json.accessToken;
  const gSpace = guest.json.spaceId;
  await req('POST', '/v1/life/todos', {
    token: gTok,
    body: { title: 'I03 guest todo A' },
  });
  await req('POST', '/v1/life/todos', {
    token: gTok,
    body: { title: 'I03 guest todo B' },
  });
  L(`guest seeded space=${gSpace}`);

  // Registered account
  const email = `i03.reg.${Date.now()}@example.com`;
  const reg = await otpRegister(email);
  const rTok = reg.accessToken;
  L(`registered user=${reg.userId}`);

  // Profile
  const profile = await req('GET', '/v1/identity/profile', { token: rTok });
  assert(profile.status === 200, 'profile');
  assert(profile.json.kind === 'registered', 'kind');
  assert(profile.json.features.cloudSync.available === false, 'no fake sync');
  const patched = await req('PATCH', '/v1/identity/profile', {
    token: rTok,
    body: { displayName: 'I03 测试员', avatarEmoji: '🌿' },
  });
  assert(patched.json.displayName === 'I03 测试员', 'displayName');
  L('profile update ok');

  // Second session
  const reg2 = await otpRegister(email);
  const sessions = await req('GET', '/v1/identity/sessions', {
    token: reg2.accessToken,
  });
  assert(sessions.status === 200, 'sessions');
  assert((sessions.json.items || []).length >= 2, 'multi session');
  const other = sessions.json.items.find((s) => !s.isCurrent && s.active);
  assert(other, 'other session');
  const rev = await req('POST', `/v1/identity/sessions/${other.id}/revoke`, {
    token: reg2.accessToken,
    body: {},
  });
  assert(rev.status < 300, 'revoke');
  // Old access should fail eventually
  const dead = await req('GET', '/v1/identity/me', { token: reg.accessToken });
  assert(dead.status === 401, 'revoked access dead');
  L('session revoke ok');

  const revOthers = await req('POST', '/v1/identity/sessions/revoke-others', {
    token: reg2.accessToken,
    body: {},
  });
  assert(revOthers.status < 300, 'revoke others');
  L(`revoke-others count=${revOthers.json.revokedCount}`);

  // Migration
  const catalog = await req('GET', '/v1/identity/migration/catalog');
  assert(catalog.json.categories?.length > 0, 'catalog');
  // Cross-account without guest proof must fail (I04 ownership)
  const denyPreview = await req('POST', '/v1/identity/migration/preview', {
    token: reg2.accessToken,
    body: {
      sourceSpaceId: gSpace,
      categories: ['life', 'personal'],
      idempotencyKey: `e2e-deny:${gSpace}:${Date.now()}`,
    },
  });
  assert(denyPreview.status >= 400, 'preview without proof denied');
  L('migration preview without proof denied ok');

  const preview = await req('POST', '/v1/identity/migration/preview', {
    token: reg2.accessToken,
    body: {
      sourceSpaceId: gSpace,
      categories: ['life', 'personal'],
      idempotencyKey: `e2e:${gSpace}:${Date.now()}`,
      sourceGuestAccessToken: gTok,
    },
  });
  assert(preview.status < 300, 'preview ' + preview.text);
  const jobId = preview.json.jobId;
  L(`migration preview job=${jobId}`);

  const exec = await req('POST', '/v1/identity/migration/execute', {
    token: reg2.accessToken,
    body: {
      jobId,
      categories: ['life', 'personal'],
      conflictPolicy: 'keep_both',
      sourceDisposition: 'retain',
    },
  });
  assert(exec.status < 300, 'exec ' + exec.text);
  assert(exec.json.status === 'completed', 'completed');
  L('migration execute ok');

  // Idempotent replay
  const exec2 = await req('POST', '/v1/identity/migration/execute', {
    token: reg2.accessToken,
    body: { jobId, categories: ['life'], conflictPolicy: 'keep_both' },
  });
  assert(exec2.json.idempotentReplay === true, 'idempotent');
  L('idempotent replay ok');

  // Cross-user deny
  const otherUser = await otpRegister(`i03.other.${Date.now()}@example.com`);
  const deny = await req('GET', `/v1/identity/migration/${jobId}`, {
    token: otherUser.accessToken,
  });
  assert(deny.status === 403 || deny.status === 401, 'cross user deny');
  L('cross-user migration deny ok');

  // Target has todos
  const todos = await req('GET', '/v1/life/todos', { token: reg2.accessToken });
  assert((todos.json.items || []).length >= 2, 'todos migrated');
  L(`target todos=${todos.json.items.length}`);

  // Empty guest upgrade path: scan own space
  const scan = await req('GET', '/v1/identity/migration/scan', {
    token: reg2.accessToken,
  });
  assert(scan.status === 200, 'scan');
  L('scan ok');

  const out = path.join(logDir, `e2e-${Date.now()}.log`);
  fs.writeFileSync(out, lines.join('\n') + '\n', 'utf8');
  L(`WROTE ${out}`);
  console.log('I03_E2E_PASS');
}

main().catch((e) => {
  console.error('I03_E2E_FAIL', e);
  fs.writeFileSync(
    path.join(logDir, `e2e-fail-${Date.now()}.log`),
    lines.join('\n') + '\n' + String(e) + '\n',
  );
  process.exit(1);
});
