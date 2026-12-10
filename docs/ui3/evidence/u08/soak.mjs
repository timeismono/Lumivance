/**
 * Stability soak — default 60 minutes of light API + optional adb navigation pulses.
 * SOAK_MS=3600000 (default). Set SOAK_MS=120000 for smoke.
 */
import { writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const base = process.env.LUMIVANCE_API || 'http://127.0.0.1:3000';
const duration = Number(process.env.SOAK_MS || 60 * 60 * 1000);
const adb = process.env.ADB || 'D:\\Android\\Sdk\\platform-tools\\adb.exe';
const serial = process.env.MUMU_SERIAL || '127.0.0.1:16384';

async function j(method, path, token, body) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { ok: res.ok, status: res.status };
}

const guest = await (await fetch(base + '/v1/identity/guest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).json();
const token = guest.accessToken || guest.tokens?.accessToken;
const start = Date.now();
const log = [];
let ok = 0;
let fail = 0;
let i = 0;

console.log('soak start', duration, 'ms');
while (Date.now() - start < duration) {
  i++;
  try {
    const r1 = await j('GET', '/v1/experience/policy', token);
    const r2 = await j('GET', '/v1/agent/runs', token);
    const r3 = await j('GET', '/v1/modules', token);
    if (r1.ok && r2.ok && r3.ok) ok++;
    else fail++;
    if (i % 20 === 0) {
      spawnSync(adb, ['-s', serial, 'shell', 'input', 'tap', '200', '2280'], { encoding: 'utf8' });
      spawnSync(adb, ['-s', serial, 'shell', 'input', 'tap', '540', '2280'], { encoding: 'utf8' });
      spawnSync(adb, ['-s', serial, 'shell', 'input', 'tap', '970', '2280'], { encoding: 'utf8' });
    }
    if (i % 10 === 0) {
      log.push({ i, at: new Date().toISOString(), ok, fail, elapsedMs: Date.now() - start });
      console.log('tick', i, 'ok', ok, 'fail', fail);
    }
  } catch (e) {
    fail++;
    log.push({ i, error: String(e.message || e), at: new Date().toISOString() });
  }
  await new Promise((r) => setTimeout(r, 3000));
}

const summary = {
  durationMs: Date.now() - start,
  iterations: i,
  ok,
  fail,
  log,
  finishedAt: new Date().toISOString(),
};
writeFileSync(join(__dirname, 'soak-summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ iterations: i, ok, fail, durationMs: summary.durationMs }, null, 2));
