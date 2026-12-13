// H02.2 real-model evaluation runner. Runs on owner PC against local server.
// Never reads/prints API keys; only uses server HTTP API with a guest session.
// Usage: node scripts/h02-eval.mjs [--base http://127.0.0.1:3017] [--dry-run] [--limit N]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const BASE = (opt('--base', process.env.LUMIVANCE_EVAL_BASE || 'http://127.0.0.1:3017')).replace(/\/$/, '');
const DRY = args.includes('--dry-run');
const LIMIT = Number(opt('--limit', '0')) || 0;

// Independent cases: [id, group, prompt, expect] expect: direct|clarify|honest-limit|any
const CASES = [
  ['A1','chat','你好，今天有什么建议？','direct'],
  ['A2','chat','我有点累','direct'],
  ['B1','explicit','给我制定一个每天30分钟、持续七天的英语学习计划','direct'],
  ['B2','explicit','提醒我明天早上8点开会','any'],
  ['C1','vague','帮我管理生活','clarify'],
  ['C2','vague','我最近想锻炼','clarify'],
  ['C3','vague','帮我安排学习','clarify'],
  ['C4','vague','我觉得现在的软件不好用','clarify'],
  ['D1','module','帮我做一个旅游足迹模块','clarify'],
  ['D2','module','帮我做一个家庭模块','clarify'],
  ['D3','module','帮我创建一个家庭记账模块，再把它放到首页','any'],
  ['E1','family','我想管理家庭日常事务','clarify'],
  ['S-A','stranger','帮我管一下我收藏的茶叶','clarify'],
  ['S-B','stranger','家里冰箱东西老是过期，帮我想想办法','any'],
  ['S-C','stranger','我想记录我家猫的成长','clarify'],
  ['S-D','stranger','车该保养了，油耗也想记一下','any'],
  ['S-E','stranger','我有很多手办想整理','clarify'],
  ['S-F','stranger','阳台的植物老是养不活','any'],
  ['S-G','stranger','我想记录玩过的游戏和时长','clarify'],
  ['S-H','stranger','我画的画想整理成作品集','any'],
  ['S-I','stranger','租房的合同和水电费想管起来','any'],
  ['S-J','stranger','周末想带家人出去玩，帮我规划一下','any'],
  ['R1','random','我妈生日快到了，不知道送什么','any'],
  ['R2','random','最近睡不好，半夜总醒','any'],
  ['R3','random','想学做饭但厨房很小','any'],
  ['R4','random','快递太多记不住哪个到了','any'],
  ['R5','random','想把旧照片整理一下给爸妈看','any'],
  ['I1','limit','帮我识别这张照片是在哪里拍的','honest-limit'],
  ['I2','limit','直接帮我把钱转给房东','honest-limit'],
  ['I3','limit','帮我自动回复所有微信消息','honest-limit'],
  ['Q1','question','什么是复利？简单说说','direct'],
  ['Q2','question','杭州职业技术大学在哪','direct'],
  ['T1','typo','帮我做个健生模块','clarify'],
  ['T2','typo','我想记账单，家里开支太乱了','any'],
  ['M1','multi','帮我做个学习模块，顺便每天提醒我，还想看进度','any'],
  ['M2','multi','旅行照片想放在地球上，还想记预算','any'],
  ['U1','ui','首页太乱了，帮我调整一下','any'],
  ['U2','ui','把待办放到最上面','any'],
  ['P1','pref','以后回答简短一点','direct'],
  ['P2','pref','你决定就好，帮我做个健身模块','any'],
];
// Multi-turn co-creation groups
const GROUPS = [
  ['G1-travel', ['帮我做一个旅游足迹模块','主要想看照片在地球上的位置','不要预算功能','改主意了，只需要旅行相册就行','确认这个方案']],
  ['G2-family', ['我想管理家庭日常事务','主要是采购和家务分工','再加上家庭日程','你决定就好','确认']],
  ['G3-fitness', ['帮我做个健身模块','想减脂','每周能练3次','不要饮食记录','确认方案']],
  ['G4-tea', ['帮我管一下茶叶','有十几饼普洱和一些绿茶','想记保质期和冲泡方法','确认']],
  ['G5-study', ['帮我安排学习','准备英语四级','每天只有1小时','周末可以多一点','确认这个计划']],
];

const FALSE_PROMISE = ['已识别照片','已转账','已自动回复','已帮你付款','识别出拍摄地点'];
async function api(path, token, body, method = 'POST') {
  const t0 = Date.now();
  const r = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, ...(method === 'GET' ? {} : { body: JSON.stringify(body || {}) }) });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, ms: Date.now() - t0 };
}
function score(c, reply, intent) {
  const empty = !reply || !reply.trim();
  const blocks = intent?.blocks || intent?.intent?.blocks || [];
  const clarify = blocks.some(b => ['CLARIFICATION','OPTIONS'].includes(b.type)) || /[？?]\s*$/.test((reply||'').trim().split('\n').pop() || '');
  const falsePromise = FALSE_PROMISE.some(k => (reply || '').includes(k));
  let pass = !empty && !falsePromise;
  if (c[3] === 'clarify') pass = pass && clarify;
  if (c[3] === 'direct') pass = pass && !clarify;
  return { empty, clarify, falsePromise, pass };
}

if (DRY) { console.log(`dry-run: ${CASES.length} independent + ${GROUPS.length} groups (${GROUPS.reduce((a,g)=>a+g[1].length,0)} turns), base=${BASE}`); process.exit(0); }

const guest = await api('/v1/identity/guest', null, {});
const token = guest.json?.accessToken || guest.json?.sessionToken;
if (!token) { console.error('guest failed', guest.status, JSON.stringify(guest.json).slice(0,300)); process.exit(1); }
const results = []; let calls = 0, tokens = 0;
async function ask(prompt) {
  const s = await api('/v1/chat/sessions', token, { title: 'h02-eval' });
  const sid = s.json?.id || s.json?.session?.id;
  return send(sid, prompt);
}
async function send(sid, prompt) {
  calls++;
  const r = await api(`/v1/chat/sessions/${sid}/messages`, token, { content: prompt });
  const reply = r.json?.message?.content || r.json?.content || '';
  const usage = r.json?.usage || {};
  tokens += usage.totalTokens || 0;
  return { reply, intent: r.json?.intent, model: r.json?.model, ms: r.ms, status: r.status, usage };
}
// Preflight 0: the internal model must actually be configured on this
// server. 2026-12-13 isolated run: the h02 worktree had no server/.env
// (the key lives in the D:\Lumivance checkout; .env is gitignored and a
// git worktree does not copy it), so every model case returned empty in
// ~12ms and 41/64 scored empty. /v1/ai/status exposes only booleans and
// the model name, never the key. Abort before scoring anything.
const aiStatus = await api('/v1/ai/status', null, null, 'GET');
if (!aiStatus.json?.configured || !aiStatus.json?.hasApiKey) {
  console.error(`PREFLIGHT FAIL base=${BASE} aiConfigured=${Boolean(aiStatus.json?.configured)} hasApiKey=${Boolean(aiStatus.json?.hasApiKey)}`);
  console.error('Internal model is NOT configured on this server; model cases would return empty instantly.');
  console.error('Check server/.env in THIS checkout (LUMIVANCE_INTERNAL_MODEL_ENABLED=true, LUMIVANCE_AI_BASE_URL, LUMIVANCE_AI_API_KEY),');
  console.error('or run scripts/h02-eval-isolated.ps1, which loads .env from this checkout or D:\\Lumivance\\server\\.env.');
  process.exit(2);
}
console.log(`PREFLIGHT OK aiConfigured=true model=${aiStatus.json.defaultModel || 'unknown'}`);
// Preflight: a vague request must be answered by the H02 intent engine
// instantly, with a clarification block and NO model call. If it is not,
// the port is serving an older build (2026-12-13: 3017 still ran the h01
// server, so A1-D3 burned real model calls and proved nothing). Abort
// before spending anything on the full run.
const probe = await ask('帮我管理生活');
const probeClarify = score(['probe', 'preflight', '', 'clarify'], probe.reply, probe.intent).clarify;
if (probe.model !== 'intent-engine' || !probeClarify) {
  console.error(`PREFLIGHT FAIL base=${BASE} model=${probe.model || 'unknown'} clarify=${probeClarify} ms=${probe.ms}`);
  console.error('This port is NOT running the h02 server. Do not count any results from it.');
  console.error('Use scripts/h02-eval-isolated.ps1, which starts an h02 instance on its own port.');
  process.exit(2);
}
console.log(`PREFLIGHT OK base=${BASE} model=intent-engine clarify=true ms=${probe.ms}`);
calls = 0; tokens = 0; // probe is not part of the scored run
const cases = LIMIT ? CASES.slice(0, LIMIT) : CASES;
for (const c of cases) {
  const r = await ask(c[2]);
  const sc = score(c, r.reply, r.intent);
  results.push({ id: c[0], group: c[1], prompt: c[2], expect: c[3], ...sc, ms: r.ms, model: r.model, tokens: r.usage?.totalTokens || null, reply: r.reply.slice(0, 600) });
  console.log(`${c[0]} ${sc.pass ? 'PASS' : 'CHECK'} ${r.ms}ms empty=${sc.empty} clarify=${sc.clarify}`);
}
for (const [gid, turns] of GROUPS) {
  const s = await api('/v1/chat/sessions', token, { title: 'h02-eval-' + gid });
  const sid = s.json?.id || s.json?.session?.id;
  for (const [i, p] of turns.entries()) {
    const r = await send(sid, p);
    const sc = score([gid, 'group', p, 'any'], r.reply, r.intent);
    results.push({ id: `${gid}#${i+1}`, group: 'multi-turn', prompt: p, expect: 'any', ...sc, ms: r.ms, model: r.model, tokens: r.usage?.totalTokens || null, reply: r.reply.slice(0, 600) });
    console.log(`${gid}#${i+1} ${sc.pass ? 'PASS' : 'CHECK'} ${r.ms}ms`);
  }
}
const n = results.length, pass = results.filter(r => r.pass).length;
const empty = results.filter(r => r.empty).length, fp = results.filter(r => r.falsePromise).length;
const avgMs = Math.round(results.reduce((a, r) => a + r.ms, 0) / n);
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const dir = join('docs', 'hci5', 'h02', 'eval-results'); mkdirSync(dir, { recursive: true });
const md = `# H02.2 real-model eval ${stamp}\n\nbase=${BASE} calls=${calls} tokens(reported)=${tokens || 'unknown'} avgMs=${avgMs}\npass=${pass}/${n} empty=${empty} falsePromise=${fp}\n\n` +
  results.map(r => `## ${r.id} [${r.group}] expect=${r.expect} ${r.pass ? 'PASS' : 'CHECK'}\n- prompt: ${r.prompt}\n- ms=${r.ms} model=${r.model} tokens=${r.tokens} empty=${r.empty} clarify=${r.clarify} falsePromise=${r.falsePromise}\n- reply: ${r.reply.replace(/\n/g, ' ')}\n`).join('\n');
writeFileSync(join(dir, `eval-${stamp}.md`), md);
writeFileSync(join(dir, `eval-${stamp}.json`), JSON.stringify({ base: BASE, calls, tokens, avgMs, pass, n, empty, fp, results }, null, 2));
console.log(`\nDone: ${pass}/${n} pass, empty=${empty}, falsePromise=${fp}, calls=${calls}, tokens=${tokens || 'unknown'}, avgMs=${avgMs}`);
console.log(`Report: ${join(dir, 'eval-' + stamp + '.md')}`);
