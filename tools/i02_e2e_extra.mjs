import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const base = 'http://127.0.0.1:3000';
const mailDir = 'D:/Lumivance/server/.local/mail';
const psql = 'C:/pgsql/bin/psql.exe';

async function req(method, p, body) {
  const r = await fetch(base + p, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const t = await r.text();
  let json;
  try {
    json = JSON.parse(t);
  } catch {
    json = { raw: t };
  }
  return { status: r.status, json };
}

function newestMail(since) {
  const files = fs
    .readdirSync(mailDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ f, t: fs.statSync(path.join(mailDir, f)).mtimeMs }))
    .filter((x) => x.t >= since - 50)
    .sort((a, b) => b.t - a.t);
  return files[0] ? path.join(mailDir, files[0].f) : null;
}

async function waitMail(since) {
  for (let i = 0; i < 30; i++) {
    const m = newestMail(since);
    if (m) return m;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('no mail');
}

function codeOf(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8')).text.match(/(\d{6})/)[1];
}

const lines = [];
const L = (m) => {
  console.log(m);
  lines.push(m);
};

const email = `i02.expire.${Date.now()}@example.com`;
const t0 = Date.now();
const ch = await req('POST', '/v1/identity/otp/request', { email, purpose: 'login' });
const mf = await waitMail(t0);
const code = codeOf(mf);
execFileSync(
  psql,
  [
    '-U',
    'lumivance',
    '-d',
    'lumivance_dev',
    '-c',
    `UPDATE otp_challenges SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = '${ch.json.challengeId}';`,
  ],
  { env: { ...process.env, PGPASSWORD: 'lumivance' } },
);
const exp = await req('POST', '/v1/identity/otp/verify', {
  challengeId: ch.json.challengeId,
  code,
  consentAccepted: true,
});
L(`expired status=${exp.status} code=${exp.json.code}`);
if (exp.json.code !== 'OTP_EXPIRED') throw new Error('expected OTP_EXPIRED');

const email2 = `i02.conc.${Date.now()}@example.com`;
const t1 = Date.now();
const ch2 = await req('POST', '/v1/identity/otp/request', { email: email2, purpose: 'login' });
const mf2 = await waitMail(t1);
const code2 = codeOf(mf2);
const body = { challengeId: ch2.json.challengeId, code: code2, consentAccepted: true };
const [a, b] = await Promise.all([
  req('POST', '/v1/identity/otp/verify', body),
  req('POST', '/v1/identity/otp/verify', body),
]);
L(`concurrent statuses=${a.status},${b.status} codes=${a.json.code || 'ok'},${b.json.code || 'ok'}`);
const okCount = [a, b].filter((x) => x.status < 300).length;
if (okCount !== 1) throw new Error('expected exactly one concurrent success, got ' + okCount);

fs.mkdirSync('D:/Lumivance/docs/ui3/evidence/i02', { recursive: true });
fs.writeFileSync('D:/Lumivance/docs/ui3/evidence/i02/e2e-extra.log', lines.join('\n') + '\n');
console.log('EXTRA_PASS');
