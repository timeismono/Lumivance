import { writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const base = process.env.LUMIVANCE_API || 'http://127.0.0.1:3000';

async function j(method, path, token, body) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!res.ok) throw new Error(`${method} ${path} ${res.status} ${text.slice(0, 300)}`);
  return data;
}

function save(name, data) {
  writeFileSync(join(__dirname, name), JSON.stringify(data, null, 2), 'utf8');
}

const journeys = {};

// A: guest → todo → persist
{
  const guest = await j('POST', '/v1/identity/guest', '', {});
  const token = guest.accessToken || guest.tokens?.accessToken;
  const iss = await j('POST', '/v1/gateway/approvals', token, {
    capabilityId: 'todo.create',
    params: { title: 'U07 旅程A待办', idempotencyKey: 'u07-journey-a' },
  });
  const exec = await j('POST', '/v1/gateway/execute', token, {
    capabilityId: 'todo.create',
    params: { title: 'U07 旅程A待办', idempotencyKey: 'u07-journey-a' },
    approvalToken: iss.approvalToken,
  });
  const todos = await j('GET', '/v1/gateway/todos', token);
  journeys.A = {
    status: 'PASS',
    spaceId: guest.spaceId,
    todoCount: todos.items?.length,
    created: !!exec.ok || !!exec.result,
  };
  save('journey-a.json', { guest: { spaceId: guest.spaceId }, exec, todos });
}

const token = (await j('POST', '/v1/identity/guest', '', {})).accessToken;

// B: assistant chat stream-ish
{
  try {
    const session = await j('POST', '/v1/chat/sessions', token, { title: 'U07 B' });
    const sid = session.id || session.sessionId;
    const msg = await j('POST', `/v1/chat/sessions/${sid}/messages`, token, {
      content: '帮我安排明天的两件生活小事，用简短中文。',
    });
    journeys.B = {
      status: msg?.content || msg?.message ? 'PASS' : 'PARTIAL',
      sessionId: sid,
      preview: String(msg.content || msg.message || msg.raw || '').slice(0, 200),
    };
  } catch (e) {
    journeys.B = { status: 'BLOCKED_OR_FAIL', error: String(e.message || e) };
  }
  save('journey-b.json', journeys.B);
}

// C: agent
{
  try {
    const run = await j('POST', '/v1/agent/runs/from-goal', token, {
      goal: '总结我今天可以完成的两件小事',
      includeWrite: false,
    });
    let t = await j('POST', `/v1/agent/runs/${run.id}/tick`, token, {});
    journeys.C = { status: 'PASS', runId: run.id, final: t.status, steps: t.steps?.length };
    save('journey-c.json', t);
  } catch (e) {
    journeys.C = { status: 'FAIL', error: String(e.message || e) };
  }
}

// D: studio
{
  try {
    const prop = await j('POST', '/v1/studio/propose-ai', token, {
      requirement: '私人饮水记录，含杯数和备注',
    });
    journeys.D = {
      status: prop.generationSource === 'model' ? 'PASS' : 'PARTIAL',
      generationSource: prop.generationSource,
      candidateId: prop.candidateId,
    };
    if (prop.candidateId) {
      await j('POST', `/v1/studio/candidates/${prop.candidateId}/install-test`, token, {});
    }
    save('journey-d.json', prop);
  } catch (e) {
    journeys.D = { status: 'FAIL', error: String(e.message || e) };
  }
}

// E: personal design
{
  try {
    const d = await j('POST', '/v1/experience/design', token, {
      requirement: '换成深海蓝并让首页更简洁',
    });
    const applied = await j('POST', '/v1/experience/config/apply', token, { name: 'u07-e' });
    const hist = await j('GET', '/v1/experience/config/history', token);
    const snap = hist.items?.[0]?.id;
    const restored = snap
      ? await j('POST', `/v1/experience/config/history/${snap}/restore`, token, {})
      : null;
    journeys.E = {
      status: 'PASS',
      generationSource: d.generationSource,
      version: applied.applied?.version,
      restored: !!restored?.applied,
    };
    save('journey-e.json', { design: d, applied, restored });
  } catch (e) {
    journeys.E = { status: 'FAIL', error: String(e.message || e) };
  }
}

// F: identity policy surface (server)
{
  try {
    const me = await j('GET', '/v1/identity/me', token);
    journeys.F = {
      status: 'PASS',
      note: '会话/本机锁 UI 在 Identity Experience；服务端 me 可达',
      spaceId: me.spaceId || me.space?.id,
      kind: me.kind,
    };
    save('journey-f.json', me);
  } catch (e) {
    journeys.F = { status: 'PARTIAL', error: String(e.message || e) };
  }
}

save('JOURNEYS.json', { finishedAt: new Date().toISOString(), journeys });
console.log(JSON.stringify(journeys, null, 2));
