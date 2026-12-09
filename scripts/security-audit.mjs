#!/usr/bin/env node
/**
 * P28 repo security audit — no network, no secret values printed.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'fs';
import { dirname, join, relative } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const notes = [];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (['node_modules', '.git', 'build', 'dist', '.gradle', 'data'].includes(name)) {
      continue;
    }
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// 1) secrets must not be committed
for (const bad of ['.env', 'server/.env']) {
  // existence on disk is OK; git tracking checked via content patterns in tracked files
  if (existsSync(join(root, bad))) {
    notes.push(`${bad} exists locally (expected); must stay gitignored`);
  }
}

const trackedish = walk(root).filter((p) =>
  /\.(ts|tsx|js|mjs|kt|kts|md|json|yml|yaml|properties|xml|env\.example)$/i.test(p),
);

const secretPatterns = [
  { re: /sk-[A-Za-z0-9]{20,}/g, label: 'openai-like-key' },
  { re: /AKIA[0-9A-Z]{16}/g, label: 'aws-access-key' },
  { re: /-----BEGIN (RSA |OPENSSH )?PRIVATE KEY-----/g, label: 'private-key' },
];

for (const file of trackedish) {
  const rel = relative(root, file).replace(/\\/g, '/');
  if (rel.endsWith('.env.example')) continue;
  if (rel.includes('package-lock.json')) continue;
  let text = '';
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  if (rel === '.env' || rel.endsWith('/.env')) {
    failures.push(`tracked_or_scanned_env:${rel}`);
    continue;
  }
  for (const { re, label } of secretPatterns) {
    re.lastIndex = 0;
    if (re.test(text)) failures.push(`${label}:${rel}`);
  }
}

// 2) lockfiles
if (!existsSync(join(root, 'server/package-lock.json'))) {
  failures.push('missing:server/package-lock.json');
} else notes.push('server/package-lock.json present');

// 3) android backup flag
const manifest = join(root, 'android/app/src/main/AndroidManifest.xml');
if (existsSync(manifest)) {
  const xml = readFileSync(manifest, 'utf8');
  if (!/android:allowBackup="false"/.test(xml)) {
    failures.push('android_allowBackup_not_false');
  } else notes.push('android allowBackup=false');
}

// 4) gitignore covers .env and server/data
const gi = readFileSync(join(root, '.gitignore'), 'utf8');
for (const need of ['.env', 'server/data/', 'android/local.properties']) {
  if (!gi.includes(need.replace(/\/$/, '')) && !gi.includes(need)) {
    failures.push(`gitignore_missing:${need}`);
  }
}

console.log(JSON.stringify({ ok: failures.length === 0, failures, notes }, null, 2));
process.exit(failures.length ? 1 : 0);
