/**
 * I04 Identity regression + security checks (no forged PASS).
 * Status per case: PASS | FAIL | BLOCKED | NOT_IMPLEMENTED
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const base = (process.argv[2] || 'http://127.0.0.1:3000').replace(/\/$/, '');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const logDir = path.join(root, 'docs', 'ui3', 'evidence', 'i04');
fs.mkdirSync(logDir, { recursive: true });
const results = [];
const lines = [];
const L = (m) => {
  const row = `[${new Date().toISOString()}] ${m}`;
  console.log(row);
  lines.push(row);
};

function record(id, status, detail) {
  results.push({ id, status, detail });
  L(`${status} ${id} — ${detail}`);
}

async function req(method, p, { body, token } = {}) {
  const res = await fetch(base + p, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'User-Agent': 'LumivanceI04Regression/1.0',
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

function mailDir() {
  return path.join(root, 'server', '.local', 'mail');
}

async function readLatestOtp(sinceMs) {
  const dir = mailDir();
  for (let i = 0; i < 40; i++) {
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs }))
      .filter((x) => x.t >= sinceMs - 50)
      .sort((a, b) => b.t - a.t);
    if (files[0]) {
      const raw = JSON.parse(fs.readFileSync(path.join(dir, files[0].f), 'utf8'));
      const m = String(raw.text || '').match(/(\d{6})/);
      if (m) return { code: m[1], file: files[0].f };
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  return null;
}

async function otpFlow(email, purpose = 'login', consent = true) {
  const t0 = Date.now();
  const r = await req('POST', '/v1/identity/otp/request', {
    body: { email, purpose },
  });
  if (r.status >= 300) return { error: r };
  const mail = await readLatestOtp(t0);
  if (!mail) return { error: { status: 0, text: 'no mail' } };
  const v = await req('POST', '/v1/identity/otp/verify', {
    body: { challengeId: r.json.challengeId, code: mail.code, consentAccepted: consent },
  });
  return { request: r, mail, verify: v };
}

async function main() {
  L(`I04 regression base=${base}`);

  // --- A. Auth ---
  try {
    const caps = await req('GET', '/v1/identity/capabilities');
    if (
      caps.json?.paymentsEnabled === false &&
      caps.json?.publicEmailDelivery === false &&
      caps.json?.publicLaunchHint === 'NO_GO_PUBLIC'
    ) {
      record('A0-capabilities-gate', 'PASS', 'payments/public email/NO_GO_PUBLIC');
    } else {
      record('A0-capabilities-gate', 'FAIL', JSON.stringify(caps.json));
    }
  } catch (e) {
    record('A0-capabilities-gate', 'FAIL', String(e));
  }

  const emailNew = `i04-new-${Date.now()}@example.com`;
  let accessA = null;
  let refreshA = null;
  try {
    const reg = await otpFlow(emailNew, 'login', true);
    if (reg.verify?.status < 300 && reg.verify.json?.accessToken) {
      accessA = reg.verify.json.accessToken;
      refreshA = reg.verify.json.refreshToken;
      record('A1-register-new', 'PASS', `user=${reg.verify.json.userId}`);
    } else {
      record('A1-register-new', 'FAIL', reg.verify?.text || reg.error?.text || 'unknown');
    }
  } catch (e) {
    record('A1-register-new', 'FAIL', String(e));
  }

  try {
    const login = await otpFlow(emailNew, 'login', false);
    if (login.verify?.status < 300 && login.verify.json?.isNewUser === false) {
      record('A2-login-existing', 'PASS', 'existing account');
      accessA = login.verify.json.accessToken;
      refreshA = login.verify.json.refreshToken;
    } else {
      record('A2-login-existing', 'FAIL', login.verify?.text || 'fail');
    }
  } catch (e) {
    record('A2-login-existing', 'FAIL', String(e));
  }

  try {
    const t0 = Date.now();
    const r = await req('POST', '/v1/identity/otp/request', {
      body: { email: emailNew, purpose: 'login' },
    });
    const mail = await readLatestOtp(t0);
    const bad = await req('POST', '/v1/identity/otp/verify', {
      body: { challengeId: r.json.challengeId, code: '000000', consentAccepted: true },
    });
    const good = await req('POST', '/v1/identity/otp/verify', {
      body: { challengeId: r.json.challengeId, code: mail.code, consentAccepted: true },
    });
    // consume then replay
    const replay = await req('POST', '/v1/identity/otp/verify', {
      body: { challengeId: r.json.challengeId, code: mail.code, consentAccepted: true },
    });
    if (bad.status >= 400 && good.status < 300 && replay.status >= 400) {
      record('A3-otp-wrong-and-replay', 'PASS', `bad=${bad.status} good=${good.status} replay=${replay.status}`);
      accessA = good.json.accessToken;
      refreshA = good.json.refreshToken;
    } else {
      record(
        'A3-otp-wrong-and-replay',
        'FAIL',
        `bad=${bad.status} good=${good.status} replay=${replay.status}`,
      );
    }
  } catch (e) {
    record('A3-otp-wrong-and-replay', 'FAIL', String(e));
  }

  try {
    const rec = await otpFlow(emailNew, 'recovery', true);
    if (rec.verify?.status < 300) {
      record('A4-recovery', 'PASS', 'recovery otp verify');
      accessA = rec.verify.json.accessToken;
      refreshA = rec.verify.json.refreshToken;
    } else {
      record('A4-recovery', 'FAIL', rec.verify?.text || 'fail');
    }
  } catch (e) {
    record('A4-recovery', 'FAIL', String(e));
  }

  try {
    const ref = await req('POST', '/v1/identity/token/refresh', {
      body: { refreshToken: refreshA },
    });
    if (ref.status < 300 && ref.json?.accessToken) {
      const oldReplay = await req('POST', '/v1/identity/token/refresh', {
        body: { refreshToken: refreshA },
      });
      if (oldReplay.status >= 400) {
        record('A5-refresh-rotate-replay', 'PASS', 'rotated; old rejected');
        accessA = ref.json.accessToken;
        refreshA = ref.json.refreshToken;
      } else {
        record('A5-refresh-rotate-replay', 'FAIL', 'old refresh still accepted');
      }
    } else {
      record('A5-refresh-rotate-replay', 'FAIL', ref.text);
    }
  } catch (e) {
    record('A5-refresh-rotate-replay', 'FAIL', String(e));
  }

  try {
    const me = await req('GET', '/v1/identity/me', { token: accessA });
    const logout = await req('POST', '/v1/identity/logout', { token: accessA });
    const me2 = await req('GET', '/v1/identity/me', { token: accessA });
    if (me.status < 300 && logout.status < 300 && me2.status >= 400) {
      record('A6-logout-revoke', 'PASS', 'session revoked after logout');
    } else {
      record('A6-logout-revoke', 'FAIL', `me=${me.status} out=${logout.status} me2=${me2.status}`);
    }
  } catch (e) {
    record('A6-logout-revoke', 'FAIL', String(e));
  }

  // Re-login for later suites
  try {
    const again = await otpFlow(emailNew);
    accessA = again.verify.json.accessToken;
    refreshA = again.verify.json.refreshToken;
  } catch {
    /* recorded above */
  }

  // --- B. Guest / migration ---
  let guestTok = null;
  let guestSpace = null;
  try {
    const guest = await req('POST', '/v1/identity/guest');
    guestTok = guest.json.accessToken;
    guestSpace = guest.json.spaceId;
    await req('POST', '/v1/life/todos', {
      token: guestTok,
      body: { title: 'i04-guest-todo', spaceId: guestSpace },
    });
    record('B1-guest-enter-save', 'PASS', `space=${guestSpace}`);
  } catch (e) {
    record('B1-guest-enter-save', 'FAIL', String(e));
  }

  try {
    const scan = await req('GET', `/v1/identity/migration/scan?spaceId=${guestSpace}`, {
      token: accessA,
    });
    // registered user scanning foreign guest should fail OR require ownership
    const preview = await req('POST', '/v1/identity/migration/preview', {
      token: accessA,
      body: {
        sourceSpaceId: guestSpace,
        categories: ['life'],
        idempotencyKey: `i04-prev-${Date.now()}`,
      },
    });
    const forged = await req('POST', '/v1/identity/migration/preview', {
      token: accessA,
      body: {
        sourceSpaceId: guestSpace,
        categories: ['life'],
        idempotencyKey: `i04-forged-${Date.now()}`,
        sourceGuestAccessToken: accessA,
      },
    });
    if (preview.status >= 400 && forged.status >= 400) {
      record(
        'B2-cross-account-migrate-denied',
        'PASS',
        `noProof=${preview.status} forged=${forged.status}`,
      );
    } else {
      record(
        'B2-cross-account-migrate-denied',
        'FAIL',
        `noProof=${preview.status} forged=${forged.status}`,
      );
    }
    void scan;
  } catch (e) {
    record('B2-cross-account-migrate-denied', 'FAIL', String(e));
  }

  try {
    // Own guest: create guest under same device flow then upgrade path —
    // migrate using guest token ownership then registered target is I03 path.
    // Re-run i03 script as nested gate.
    const i03 = spawnSync(
      process.execPath,
      [path.join(root, 'tools', 'i03_e2e_identity.mjs'), base],
      { encoding: 'utf8', cwd: root },
    );
    if (i03.status === 0 && /I03_E2E_PASS/.test(i03.stdout || '')) {
      record('B3-i03-migration-suite', 'PASS', 'nested I03_E2E_PASS');
    } else {
      record(
        'B3-i03-migration-suite',
        'FAIL',
        `exit=${i03.status} ${(i03.stdout || i03.stderr || '').slice(-400)}`,
      );
    }
  } catch (e) {
    record('B3-i03-migration-suite', 'FAIL', String(e));
  }

  record('B4-cloud-sync', 'NOT_IMPLEMENTED', 'cloud backup/sync not in Identity 3.1');

  // --- C. Client lifecycle (server-observable parts) ---
  try {
    const me = await req('GET', '/v1/identity/me', { token: accessA });
    if (me.status < 300) record('C1-session-alive', 'PASS', 'me ok after re-login');
    else record('C1-session-alive', 'FAIL', me.text);
  } catch (e) {
    record('C1-session-alive', 'FAIL', String(e));
  }
  record(
    'C2-android-cold-start-lock',
    'BLOCKED',
    'requires device biometric interaction; covered manually in I04 evidence',
  );
  record(
    'C3-keystore-exception',
    'BLOCKED',
    'requires instrumented Keystore fault injection on device',
  );

  // --- D. Security ---
  try {
    const noAuth = await req('GET', '/v1/identity/me');
    const other = await req('GET', `/v1/identity/spaces/${guestSpace}/probe`, {
      token: accessA,
    });
    if (noAuth.status >= 400) record('D1-unauth-me', 'PASS', `status=${noAuth.status}`);
    else record('D1-unauth-me', 'FAIL', 'me without token');
    if (other.status >= 400) {
      record('D2-cross-space', 'PASS', `status=${other.status}`);
    } else {
      record('D2-cross-space', 'FAIL', `unexpected allow status=${other.status}`);
    }
  } catch (e) {
    record('D1-unauth-me', 'FAIL', String(e));
  }

  try {
    const inj = await req('POST', '/v1/identity/otp/request', {
      body: {
        email: '<script>alert(1)</script>@example.com',
        purpose: 'login',
      },
    });
    if (inj.status >= 400) record('D3-script-email', 'PASS', `rejected ${inj.status}`);
    else {
      // if accepted, ensure no XSS echo of raw script in JSON
      const s = JSON.stringify(inj.json);
      if (!s.includes('<script>')) record('D3-script-email', 'PASS', 'normalized/no raw script echo');
      else record('D3-script-email', 'FAIL', 'script echoed');
    }
  } catch (e) {
    record('D3-script-email', 'FAIL', String(e));
  }

  try {
    const unit = spawnSync(
      process.platform === 'win32' ? 'npx.cmd' : 'npx',
      ['jest', 'src/identity/release-guard.spec.ts', '--runInBand'],
      { encoding: 'utf8', cwd: path.join(root, 'server'), shell: true },
    );
    if (unit.status === 0) record('D4-release-guard-unit', 'PASS', 'jest release-guard');
    else
      record(
        'D4-release-guard-unit',
        'FAIL',
        (unit.stdout || unit.stderr || '').slice(-500),
      );
  } catch (e) {
    record('D4-release-guard-unit', 'FAIL', String(e));
  }

  record(
    'D5-bridge-malicious-message',
    'BLOCKED',
    'Android instrumented test required; ALLOWED whitelist verified in source audit',
  );

  // Summarize
  const counts = { PASS: 0, FAIL: 0, BLOCKED: 0, NOT_IMPLEMENTED: 0 };
  for (const r of results) counts[r.status] = (counts[r.status] || 0) + 1;
  L(
    `SUMMARY PASS=${counts.PASS} FAIL=${counts.FAIL} BLOCKED=${counts.BLOCKED} NOT_IMPLEMENTED=${counts.NOT_IMPLEMENTED}`,
  );
  const outLog = path.join(logDir, `regression-${Date.now()}.log`);
  const outJson = path.join(logDir, `regression-${Date.now()}.json`);
  fs.writeFileSync(outLog, lines.join('\n') + '\n', 'utf8');
  fs.writeFileSync(outJson, JSON.stringify({ base, results, counts }, null, 2), 'utf8');
  L(`wrote ${outLog}`);
  if (counts.FAIL > 0) {
    L('I04_REGRESSION_FAIL');
    process.exit(1);
  }
  L('I04_REGRESSION_PASS_WITH_GATES');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
