// Single-owner LAN companion. No model credentials or identity tokens enter the browser.
const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');
const http = require('node:http');
const crypto = require('node:crypto');
const { Readable } = require('node:stream');
const home = path.join(process.env.LOCALAPPDATA, 'LumivanceOwnerH01');
const dir = path.join(home, 'iphone');
const read = name => fs.readFileSync(path.join(dir, name));
const assets = path.resolve(__dirname, '../android/app/src/main/assets/living');
const address = '192.168.31.6';
const phone = process.argv[2];
if (!/^192\.168\.31\.(?:[1-9]|[1-9]\d|1\d\d|2[0-4]\d|25[0-4])$/.test(phone)) throw Error('Invalid phone');
const prefix = '/' + read('pair').toString().trim() + '/';
const origin = 'https://' + address + ':8445';
const sessionFile = path.join(dir, 'guest.bin');
const key = crypto.createHmac('sha256', fs.readFileSync(path.join(home,'app-pw'))).update('iphone-guest').digest();
function loadSession() {
  if (!fs.existsSync(sessionFile)) return null;
  const bytes = fs.readFileSync(sessionFile);
  const cipher = crypto.createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
  cipher.setAuthTag(bytes.subarray(12,28));
  return JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString());
}
let guest = loadSession();
let pending;
async function ensureGuest() {
  if (guest && Date.parse(guest.expiresAt) > Date.now()+30000) return guest;
  if (!pending) pending = login().finally(() => { pending = null; });
  return pending;
}
const api = 'http://127.0.0.1:3017/v1/';
async function login() {
  const response = await fetch(api + (guest ? 'identity/token/refresh' : 'identity/guest'), {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify(guest ? {refreshToken:guest.refreshToken} : {}), signal:AbortSignal.timeout(10000)
  });
  if (!response.ok) throw Error('identity');
  const {accessToken, refreshToken, expiresAt} = await response.json();
  if (!accessToken || !refreshToken || !expiresAt) throw Error('invalid identity');
  const next = {accessToken,refreshToken,expiresAt};
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(next)),cipher.final()]);
  fs.writeFileSync(sessionFile+'.tmp',Buffer.concat([iv,cipher.getAuthTag(),encrypted]));
  fs.renameSync(sessionFile+'.tmp',sessionFile);
  guest = next;
  return guest;
}
const reads = /^(life\/today|personal\/diaries|memory(?:\/settings)?|modules(?:\/[\w-]+\/records)?|experience\/prefs|ai\/center\/(?:providers|route)|chat\/sessions(?:\/[\w-]+)?)$/;
const writes = /^(chat\/sessions(?:\/[\w-]+\/messages\/stream)?|chat\/requests\/[\w-]+\/cancel|life\/todos|personal\/diaries)$/;
async function forward(req,res,route) {
  const allowed = req.method === 'GET' ? reads.test(route) :
    req.method === 'POST' ? writes.test(route) :
    req.method === 'PATCH' && /^life\/todos\/[\w-]+$/.test(route);
  if (!allowed || req.headers['x-lumi-client'] !== 'iphone' ||
      (req.method !== 'GET' && req.headers.origin !== origin)) return res.writeHead(403).end();
  const abort = new AbortController();
  res.on('close',()=>abort.abort());
  let body='';
  req.setEncoding('utf8');
  for await (const part of req) {
    body+=part;
    if(body.length>32000) return res.writeHead(413).end();
  }
  const session=await ensureGuest();
  const upstream=await fetch(api+route,{
    method:req.method, signal:abort.signal, redirect:'error',
    headers:{Authorization:'Bearer '+session.accessToken,'Content-Type':'application/json'},
    body:body || undefined
  });
  if (!upstream.ok) {
    if (upstream.status===401 && session===guest) guest.expiresAt='1970-01-01';
    await upstream.body?.cancel();
    return res.writeHead(upstream.status).end();
  }
  res.writeHead(200,{'Content-Type':upstream.headers.get('content-type')});
  res.flushHeaders();
  Readable.fromWeb(upstream.body).on('error',()=>res.destroy()).pipe(res);
}
const html=fs.readFileSync(path.join(assets,'index.html'),'utf8')
  .replace(/<title>.*<\/title>/,'<title>Lumivance</title><link rel="manifest" href="manifest.webmanifest"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Lumivance"><link rel="apple-touch-icon" href="icon.png"><meta name="theme-color" content="#e9ede8">')
  .replace('</head>','<link rel="stylesheet" href="iphone.css"></head>')
  .replace('<script src="ll4-boot.js">','<script src="bridge.js"></script><script src="ll4-boot.js">');
const types={'.css':'text/css','.js':'text/javascript','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
async function serve(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
  if(req.headers.host!==address+':8445'|| !req.url.startsWith(prefix)) return res.writeHead(404).end();
  const resource=req.url.slice(prefix.length).split('?')[0];
  if(resource.startsWith('api/'))return forward(req,res,resource.slice(4));
  if(req.method!=='GET')return res.writeHead(405).end();
  if(!resource)return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);
  if(!/^[\w/-]+\.[\w]+$/.test(resource))return res.writeHead(404).end();
  const type=types[path.extname(resource)];
  const local=['bridge.js','iphone.css','sw.js','manifest.webmanifest'].includes(resource);
  const file=resource==='icon.png'? path.join(assets,'../../res/mipmap-xxxhdpi/ic_launcher.png'):path.join(local?__dirname:assets,resource);
  if(!type || !fs.existsSync(file))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':type});
  fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
}
function bind(server,port){
  server.on('connection',socket=>{if(socket.remoteAddress!==phone)socket.destroy();});
  server.listen(port,address,()=>console.log('Ready',port));
}
bind(https.createServer({key:read('leaf.key'),cert:read('leaf.pem'),minVersion:'TLSv1.2'},(req,res)=>{
  serve(req,res).catch(()=>res.headersSent?res.destroy():res.writeHead(503).end());
}),8445);
const setup = http.createServer((req,res)=>{
  if(req.url!=='/'+read('install').toString().trim()+'/Lumivance.cer'||req.method!=='GET')return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':'application/x-x509-ca-cert','Cache-Control':'no-store'}).end(read('owner.cer'));
});
bind(setup,8098);
setTimeout(()=>setup.close(),3600000).unref();