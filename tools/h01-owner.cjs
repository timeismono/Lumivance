const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');
const http = require('node:http');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const data = path.join(process.env.LOCALAPPDATA, 'LumivanceOwnerH01');
const read = name => fs.readFileSync(path.join(data, name), 'utf8').trim();
const dependency = name => require(path.join(root, 'server/node_modules', name));
const config = dependency('dotenv').parse(fs.readFileSync(process.argv[2]));
const model = config.LUMIVANCE_AI_MODELS?.split(',').map(s => s.trim()).find(s => /^MiniMax/i.test(s));
if (!model || !config.LUMIVANCE_AI_API_KEY || !config.LUMIVANCE_AI_BASE_URL?.startsWith('https://')) {
  throw Error('Authorized internal model configuration missing');
}
for (const name of Object.keys(process.env)) {
  if (/^(SMTP_|OTP_|IDENTITY_|LUMIVANCE_AI_|LUMIVANCE_INTERNAL_MODEL|ALLOW_INSECURE_OTP)/.test(name)) delete process.env[name];
}
const password = read('app-pw');
Object.assign(process.env, {
  NODE_ENV: 'development', LUMIVANCE_RELEASE_MODE: 'development', EMAIL_PROVIDER: 'file',
  DATABASE_URL: 'postgres://lumiowner:' + password + '@127.0.0.1:55474/postgres',
  LUMIVANCE_AI_MODELS: model, LUMIVANCE_AI_BASE_URL: config.LUMIVANCE_AI_BASE_URL,
  LUMIVANCE_AI_API_KEY: config.LUMIVANCE_AI_API_KEY, LUMIVANCE_INTERNAL_MODEL_ENABLED: 'true',
});
for (const name of ['IDENTITY_PEPPER', 'LUMIVANCE_VAULT_KEY']) {
  process.env[name] = crypto.createHmac('sha256', password).update(name).digest('hex');
}
process.chdir(data);
dependency('reflect-metadata');
const { NestFactory } = dependency('@nestjs/core');
const { ValidationPipe } = dependency('@nestjs/common');
const { AppModule } = require(path.join(root, 'server/dist/app.module'));
const { checkDatabase } = require(path.join(root, 'server/dist/db/client'));
const phone = process.argv[3];
async function start() {
  if (!(await checkDatabase()).ok) throw Error('Database unavailable');
  const app = await NestFactory.create(AppModule, { logger: ['log'], abortOnError: false });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.listen(3017, '127.0.0.1');
  if (phone) {
    const addr = phone.startsWith('192.168.150.') ? '192.168.150.222' : '192.168.31.6';
    if (!/^192\.168\.(150|31)\.\d{1,3}$/.test(phone) || Number(phone.split('.')[3]) > 254) throw Error('Invalid LAN address');
    const server = https.createServer({ key: read('server.key'), cert: read('res/raw/owner_tls.pem'), minVersion: 'TLSv1.2' }, (req, res) => {
      if (req.socket.remoteAddress !== phone || (req.url !== '/health' && !req.url.startsWith('/v1/'))) {
        res.writeHead(403).end();
        return;
      }
      const upstream = http.request({ host: '127.0.0.1', port: 3017, method: req.method, path: req.url, headers: req.headers }, response => {
        res.writeHead(response.statusCode, response.headers);
        response.pipe(res);
      });
      upstream.on('error', () => res.destroy());
      res.on('close', () => upstream.destroy());
      req.pipe(upstream);
    });
    server.on('connection', socket => {
      if (socket.remoteAddress !== phone) socket.destroy();
    });
    server.listen(8443, addr, () => console.log('Owner TLS ready', addr));
  }
  console.log('Owner service ready', model, 'postgres=loopback');
}
start().catch(error => { console.error('Owner startup failed', error.name); process.exit(1); });
