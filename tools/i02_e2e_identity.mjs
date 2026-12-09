/**
 * I02 Identity E2E against live server (no mock success).
 * Usage: node tools/i02_e2e_identity.mjs [baseUrl]
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const base = (process.argv[2] || 'http://127.0.0.1:3000').replace(/\/$/, '');
const mailDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server', '.local', 'mail');
const logDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'ui3', 'evidence', 'i02');
fs.mkdirSync(logDir, { recursive: true });
fs.mkdirSync(mailDir, { recursive: true });

const lines = [];
const log = (m) => {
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

function extractCodeFromMail(filePath) {
  const j = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const m = String(j.text || '').match(/(\d{6})/);
  if (!m) throw new Error('no code in mail ' + filePath);
  // Never print code to console in CI-ish logs? For local E2E evidence we record masked.
  return { code: m[1], to: j.to, id: j.id };
}

function newestMailSince(sinceMs) {
  const files = fs
    .readdirSync(mailDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ f, t: fs.statSync(path.join(mailDir, f)).mtimeMs }))
    .filter((x) => x.t >= sinceMs - 50)
    .sort((a, b) => b.t - a.t);
  if (!files.length) return null;
  return path.join(mailDir, files[0].f);
}

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERT: ' + msg);
}

const emailA = `i02.new.${Date.now()}@example.com`;
const emailB = `i02.exist.${Date.now()}@example.com`;

async function otpFlow(email, { consent = true, expectNew } = {}) {
  const t0 = Date.now();
  const r = await req('POST', '/v1/identity/otp/request', {
    body: { email, purpose: 'login' },
  });
  assert(r.status === 200 || r.status === 201, `otp request ${r.status} ${r.text}`);
  assert(r.json.challengeId, 'challengeId');
  assert(!JSON.stringify(r.json).includes('code'), 'response must not include otp code');
  let mailFile = null;
  for (let i = 0; i < 20; i++) {
    mailFile = newestMailSince(t0);
    if (mailFile) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert(mailFile, 'mail captured');
  const { code } = extractCodeFromMail(mailFile);
  log(`mail captured for ${email} code=****** (masked) file=${path.basename(mailFile)}`);
  const v = await req('POST', '/v1/identity/otp/verify', {
    body: { challengeId: r.json.challengeId, code, consentAccepted: consent },
  });
  assert(v.status === 200 || v.status === 201, `verify ${v.status} ${v.text}`);
  if (expectNew != null) assert(v.json.isNewUser === expectNew, `isNewUser want ${expectNew}`);
  assert(v.json.accessToken && v.json.refreshToken, 'tokens');
  assert(v.json.kind === 'registered', 'kind registered');
  return v.json;
}

async function main() {
  log(`I02 E2E base=${base}`);
  const caps = await req('GET', '/v1/identity/capabilities');
  log(`capabilities ${caps.status} ${JSON.stringify(caps.json)}`);
  assert(caps.json.paymentsEnabled === false, 'paymentsEnabled false');
  assert(caps.json.publicLaunchHint === 'NO_GO_PUBLIC', 'NO_GO_PUBLIC');
  assert(caps.json.durableDatabase === true, 'durableDatabase');

  // Guest
  const guest = await req('POST', '/v1/identity/guest');
  assert(guest.status < 300, 'guest');
  assert(guest.json.durable === true, 'guest durable');
  const gMe = await req('GET', '/v1/identity/me', { token: guest.json.accessToken });
  assert(gMe.status === 200, 'guest me');
  log(`guest ok user=${gMe.json.userId} kind=${gMe.json.kind}`);

  // New register
  const reg = await otpFlow(emailA, { consent: true, expectNew: true });
  log(`register ok user=${reg.userId}`);

  // Login existing
  const login = await otpFlow(emailA, { consent: false, expectNew: false });
  log(`login ok user=${login.userId}`);
  assert(login.userId === reg.userId, 'same user');

  // Wrong code
  const tWrong = Date.now();
  const ch1 = await req('POST', '/v1/identity/otp/request', {
    body: { email: emailB, purpose: 'login' },
  });
  assert(ch1.status < 300, 'ch1');
  let mf = null;
  for (let i = 0; i < 20; i++) {
    mf = newestMailSince(tWrong);
    if (mf) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const good = extractCodeFromMail(mf).code;
  const bad = await req('POST', '/v1/identity/otp/verify', {
    body: { challengeId: ch1.json.challengeId, code: '000000', consentAccepted: true },
  });
  assert(bad.status >= 400, 'wrong code rejected');
  log(`wrong code rejected status=${bad.status} code=${bad.json?.code}`);

  // Correct after wrong
  const ok = await req('POST', '/v1/identity/otp/verify', {
    body: { challengeId: ch1.json.challengeId, code: good, consentAccepted: true },
  });
  assert(ok.status < 300, 'correct after wrong');
  log(`correct after wrong ok new=${ok.json.isNewUser}`);

  // Reuse consumed
  const reuse = await req('POST', '/v1/identity/otp/verify', {
    body: { challengeId: ch1.json.challengeId, code: good, consentAccepted: true },
  });
  assert(reuse.status >= 400, 'reuse rejected');
  log(`reuse rejected ${reuse.json?.code}`);

  // Resend cooldown
  const coolEmail = `i02.cool.${Date.now()}@example.com`;
  const c1 = await req('POST', '/v1/identity/otp/request', {
    body: { email: coolEmail, purpose: 'login' },
  });
  assert(c1.status < 300, 'cool1');
  const c2 = await req('POST', '/v1/identity/otp/request', {
    body: { email: coolEmail, purpose: 'login' },
  });
  assert(c2.status === 429, 'resend cooldown');
  log(`resend cooldown ${c2.json?.code}`);

  // Refresh rotate
  const refreshed = await req('POST', '/v1/identity/token/refresh', {
    body: { refreshToken: login.refreshToken },
  });
  assert(refreshed.status < 300, 'refresh');
  assert(refreshed.json.accessToken, 'new access');
  assert(refreshed.json.refreshToken, 'new refresh');
  const oldRefresh = await req('POST', '/v1/identity/token/refresh', {
    body: { refreshToken: login.refreshToken },
  });
  assert(oldRefresh.status >= 400, 'old refresh rejected');
  log('refresh rotate + replay detection ok');

  // Logout
  const lo = await req('POST', '/v1/identity/logout', { token: refreshed.json.accessToken });
  assert(lo.status < 300, 'logout');
  const meAfter = await req('GET', '/v1/identity/me', { token: refreshed.json.accessToken });
  assert(meAfter.status === 401, 'me after logout');
  log('logout ok');

  // Isolation
  const u1 = await otpFlow(`i02.iso1.${Date.now()}@example.com`, { expectNew: true });
  const u2 = await otpFlow(`i02.iso2.${Date.now()}@example.com`, { expectNew: true });
  const probe = await req('GET', `/v1/identity/spaces/${u2.spaceId}/probe`, {
    token: u1.accessToken,
  });
  assert(probe.status === 403 || probe.status === 401, 'isolation');
  log(`isolation probe status=${probe.status}`);

  // Unauthorized
  const unauth = await req('GET', '/v1/identity/me');
  assert(unauth.status === 401, 'unauth');
  log('unauthorized ok');

  // Consent required for new user
  const consEmail = `i02.consent.${Date.now()}@example.com`;
  const tC = Date.now();
  const chC = await req('POST', '/v1/identity/otp/request', {
    body: { email: consEmail, purpose: 'login' },
  });
  let mfC = null;
  for (let i = 0; i < 20; i++) {
    mfC = newestMailSince(tC);
    if (mfC) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const codeC = extractCodeFromMail(mfC).code;
  const noConsent = await req('POST', '/v1/identity/otp/verify', {
    body: { challengeId: chC.json.challengeId, code: codeC, consentAccepted: false },
  });
  assert(noConsent.status >= 400 && noConsent.json?.code === 'CONSENT_REQUIRED', 'consent');
  log('consent required ok');

  const out = path.join(logDir, `e2e-${Date.now()}.log`);
  fs.writeFileSync(out, lines.join('\n') + '\n', 'utf8');
  log(`WROTE ${out}`);
  console.log('I02_E2E_PASS');
}

main().catch((e) => {
  console.error('I02_E2E_FAIL', e);
  const out = path.join(logDir, `e2e-fail-${Date.now()}.log`);
  fs.writeFileSync(out, lines.join('\n') + '\n' + String(e) + '\n', 'utf8');
  process.exit(1);
});
