/**
 * U07 cold-start benchmark via adb am start -W (MuMu).
 * Usage: node perf-cold.mjs
 */
import { spawnSync } from 'child_process';
import { writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const adb = process.env.ADB || 'D:\\Android\\Sdk\\platform-tools\\adb.exe';
const serial = process.env.MUMU_SERIAL || '127.0.0.1:16384';
const pkg = 'com.lumivance.app';
const activity = 'com.lumivance.app/.hybrid.HybridActivity';
const N = Number(process.env.PERF_N || 10);

function adbArgs(args) {
  return spawnSync(adb, ['-s', serial, ...args], { encoding: 'utf8' });
}

adbArgs(['connect', serial]);
const samples = [];
for (let i = 0; i < N; i++) {
  adbArgs(['shell', 'am', 'force-stop', pkg]);
  // settle
  spawnSync(process.platform === 'win32' ? 'timeout' : 'sleep', process.platform === 'win32' ? ['/t', '1', '/nobreak'] : ['1'], {
    shell: true,
  });
  const r = adbArgs(['shell', 'am', 'start', '-W', '-n', activity]);
  const out = (r.stdout || '') + (r.stderr || '');
  const total = Number((out.match(/TotalTime:\s*(\d+)/) || [])[1]);
  const wait = Number((out.match(/WaitTime:\s*(\d+)/) || [])[1]);
  const thisTime = Number((out.match(/ThisTime:\s*(\d+)/) || [])[1]);
  samples.push({ i: i + 1, totalTimeMs: total, waitTimeMs: wait, thisTimeMs: thisTime, raw: out.slice(0, 400) });
  console.log(i + 1, 'TotalTime', total);
}

function pct(arr, p) {
  const s = [...arr].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1));
  return s[idx];
}

const totals = samples.map((s) => s.totalTimeMs).filter((n) => Number.isFinite(n));
const summary = {
  serial,
  activity,
  n: totals.length,
  medianMs: pct(totals, 50),
  p90Ms: pct(totals, 90),
  maxMs: Math.max(...totals),
  minMs: Math.min(...totals),
  meanMs: Math.round(totals.reduce((a, b) => a + b, 0) / totals.length),
  samples,
  note: 'am start -W TotalTime; not comparable 1:1 with older manual Stopwatch timings',
  recordedAt: new Date().toISOString(),
};
writeFileSync(join(__dirname, 'perf-cold-raw.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ medianMs: summary.medianMs, p90Ms: summary.p90Ms, maxMs: summary.maxMs }, null, 2));
