// Explicit isolated internal-test server. Never load DB/email credentials or print keys.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const dotenv = require(path.join(root, 'server/node_modules/dotenv'));
const envPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'server/.env');
const supplied = fs.existsSync(envPath) ? dotenv.parse(fs.readFileSync(envPath)) : {};
const allowed = (supplied.LUMIVANCE_AI_MODELS || '').split(',').map(s => s.trim()).find(s => /^MiniMax/i.test(s));
for (const name of Object.keys(process.env)) {
  if (/^(DATABASE_URL|SMTP_|IDENTITY_|OTP_|LUMIVANCE_AI_|LUMIVANCE_INTERNAL_MODEL)/.test(name)) delete process.env[name];
}
if (allowed) {
  process.env.LUMIVANCE_AI_BASE_URL = supplied.LUMIVANCE_AI_BASE_URL || '';
  process.env.LUMIVANCE_AI_API_KEY = supplied.LUMIVANCE_AI_API_KEY || '';
  process.env.LUMIVANCE_AI_MODELS = allowed;
  process.env.LUMIVANCE_INTERNAL_MODEL_ENABLED = 'true';
}
process.env.NODE_ENV = 'test';
process.env.LUMIVANCE_RELEASE_MODE = 'test';
process.env.EMAIL_PROVIDER = 'file';
process.env.IDENTITY_PEPPER = crypto.randomBytes(32).toString('hex');
process.env.LUMIVANCE_VAULT_KEY = crypto.randomBytes(32).toString('hex');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lumivance-li43-'));
process.chdir(data);
require(path.join(root, 'server/node_modules/reflect-metadata'));
const { NestFactory } = require(path.join(root, 'server/node_modules/@nestjs/core'));
const { AppModule } = require(path.join(root, 'server/dist/app.module'));
(async () => {
  const app = await NestFactory.create(AppModule, { logger: false });
  await app.listen(3001, '127.0.0.1');
  console.log('Isolated LI43 service ready on loopback 3001; temporary data:', data);
  console.log('Authorized MiniMax configuration available:', !!allowed, '; guest sessions are memory-only, not restart-persistence evidence.');
  const stop = async () => { await app.close(); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
  setTimeout(stop, 30 * 60 * 1000).unref();
})().catch(e => { console.error('Isolated server failed:', e.name); process.exitCode = 1; });
