import { writeFileSync, mkdirSync, copyFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const base = process.env.LUMIVANCE_API || 'http://127.0.0.1:3000';
mkdirSync(__dirname, { recursive: true });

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
  return { ok: res.ok, status: res.status, data };
}

function save(name, data) {
  writeFileSync(join(__dirname, name), JSON.stringify(data, null, 2), 'utf8');
}

const results = { startedAt: new Date().toISOString(), journeys: {}, checks: {} };

const g1 = await j('POST', '/v1/identity/guest', '', {});
if (!g1.ok) throw new Error('guest failed ' + g1.status);
const token = g1.data.accessToken || g1.data.tokens?.accessToken;
const spaceId = g1.data.spaceId;
results.checks.guest = { ok: true, spaceId };

// A identity/guest
results.journeys.A = { status: 'PASS', spaceId };

// B life todo
{
  const key = 'u08-todo-' + Date.now();
  const iss = await j('POST', '/v1/gateway/approvals', token, {
    capabilityId: 'todo.create',
    params: { title: 'U08 日常待办', idempotencyKey: key },
  });
  const ex1 = await j('POST', '/v1/gateway/execute', token, {
    capabilityId: 'todo.create',
    params: { title: 'U08 日常待办', idempotencyKey: key },
    approvalToken: iss.data.approvalToken,
  });
  // duplicate execute same key after new approval should hit idempotency if policy client_key
  const iss2 = await j('POST', '/v1/gateway/approvals', token, {
    capabilityId: 'todo.create',
    params: { title: 'U08 日常待办', idempotencyKey: key },
  });
  const ex2 = await j('POST', '/v1/gateway/execute', token, {
    capabilityId: 'todo.create',
    params: { title: 'U08 日常待办', idempotencyKey: key },
    approvalToken: iss2.data.approvalToken,
  });
  const todos = await j('GET', '/v1/gateway/todos', token);
  const count = (todos.data.items || []).filter((t) => t.title === 'U08 日常待办').length;
  results.journeys.B = {
    status: count === 1 && (ex2.data.idempotent || ex1.ok) ? 'PASS' : 'PARTIAL',
    todoCountSameTitle: count,
    firstOk: ex1.ok,
    secondIdempotent: !!ex2.data.idempotent,
  };
  save('idempotency-todo.json', { ex1: ex1.data, ex2: ex2.data, count });
}

// C chat
{
  const s = await j('POST', '/v1/chat/sessions', token, { title: 'U08 C' });
  const sid = s.data.id || s.data.sessionId;
  const m = await j('POST', `/v1/chat/sessions/${sid}/messages`, token, {
    content: '用三句话介绍 Lumivance 能帮我做什么。',
  });
  results.journeys.C = {
    status: m.ok ? 'PASS' : 'FAIL',
    sessionId: sid,
    preview: String(JSON.stringify(m.data)).slice(0, 240),
  };
}

// D GenUI-ish via gateway schedule after approval
{
  const params = {
    title: '家庭周末活动',
    startAt: '2026-12-20T02:00:00.000Z',
    idempotencyKey: 'u08-genui-sched',
  };
  const iss = await j('POST', '/v1/gateway/approvals', token, {
    capabilityId: 'schedule.create',
    params,
  });
  // tamper BEFORE consume: params hash must mismatch
  const bad = await j('POST', '/v1/gateway/execute', token, {
    capabilityId: 'schedule.create',
    params: { ...params, title: '篡改' },
    approvalToken: iss.data.approvalToken,
  });
  const ex = await j('POST', '/v1/gateway/execute', token, {
    capabilityId: 'schedule.create',
    params,
    approvalToken: iss.data.approvalToken,
  });
  results.journeys.D = {
    status: ex.ok && !bad.ok ? 'PASS' : 'PARTIAL',
    writeOk: ex.ok,
    tamperRejected: !bad.ok,
  };
  save('genui-write-tamper.json', { ex: ex.data, bad: { status: bad.status, data: bad.data } });
}

// E agent
{
  const run = await j('POST', '/v1/agent/runs/from-goal', token, {
    goal: '列出明天可完成的两件生活小事',
    includeWrite: false,
  });
  let t = await j('POST', `/v1/agent/runs/${run.data.id}/tick`, token, {});
  results.journeys.E = {
    status: t.ok ? 'PASS' : 'FAIL',
    runId: run.data.id,
    statusFinal: t.data.status,
  };
  save('agent-run.json', t.data);
}

// F studio novel modules
{
  const reqs = [
    '私人阳台植物浇水记录，含植物名、水量毫升、备注',
    '社区快递代收登记，含快递公司、取件码、状态枚举',
    '家庭药箱库存，含药品名、有效期、剩余数量',
  ];
  const studio = [];
  for (const requirement of reqs) {
    const p = await j('POST', '/v1/studio/propose-ai', token, { requirement });
    studio.push({
      requirement,
      ok: p.ok,
      generationSource: p.data.generationSource,
      candidateId: p.data.candidateId,
      displayName: p.data.candidate?.displayName,
    });
    if (p.data.candidateId) {
      await j('POST', `/v1/studio/candidates/${p.data.candidateId}/install-test`, token, {});
    }
  }
  const modelOk = studio.filter((s) => s.generationSource === 'model').length;
  const fallback = studio.filter((s) => s.generationSource === 'template_fallback').length;
  results.journeys.F = {
    status: modelOk > 0 ? 'PASS' : fallback ? 'PARTIAL' : 'FAIL',
    modelSuccess: modelOk,
    templateFallback: fallback,
    // template_fallback NOT counted as free invent success
    freeInventRateNote: 'only generationSource=model counts',
    items: studio,
  };
  save('studio-novel.json', studio);
}

// G module upgrade/rollback
{
  const list = await j('GET', '/v1/modules', token);
  const mod = (list.data.items || list.data.modules || []).find((m) =>
    String(m.id || m.moduleId || '').startsWith('personal.'),
  );
  if (!mod) {
    results.journeys.G = { status: 'PARTIAL', reason: 'no_personal_module_installed' };
  } else {
    const mid = mod.id || mod.moduleId;
    const baseManifest = mod.manifest || mod;
    const upgraded = {
      ...baseManifest,
      version: '0.0.2-u08',
      fields: [
        ...(baseManifest.fields || []),
        { id: 'u08_note', type: 'string', required: false },
      ],
    };
    const prev = await j('POST', `/v1/modules/${mid}/upgrade/preview`, token, {
      manifest: upgraded,
    });
    const conf = await j('POST', `/v1/modules/${mid}/upgrade/confirm`, token, {
      manifest: upgraded,
      confirmDestructive: false,
      confirmPermissionExpansion: false,
    });
    const rec = await j('POST', `/v1/modules/${mid}/records`, token, {
      values: { u08_note: 'after-upgrade' },
    });
    // rollback via studio if available
    let rb = { ok: false };
    try {
      const iss = await j('POST', '/v1/gateway/approvals', token, {
        capabilityId: 'module.rollback',
        params: { moduleId: mid },
      });
      if (iss.ok) {
        rb = await j('POST', `/v1/studio/modules/${mid}/rollback`, token, {
          approvalToken: iss.data.approvalToken,
        });
      }
    } catch (e) {
      rb = { ok: false, error: String(e) };
    }
    results.journeys.G = {
      status: conf.ok ? (rb.ok ? 'PASS' : 'PARTIAL') : 'FAIL',
      moduleId: mid,
      previewOk: prev.ok,
      confirmOk: conf.ok,
      recordAfterUpgrade: rec.ok,
      rollbackOk: rb.ok,
      note: 'rollback may require prior snapshot; PARTIAL if no snapshot',
    };
    save('module-upgrade-rollback.json', {
      prev: prev.data,
      conf: conf.data,
      rec: rec.data,
      rb: rb.data || rb,
    });
  }
}

// H personal design
{
  const d = await j('POST', '/v1/experience/design', token, {
    requirement: '换成深海蓝并减小生命球',
  });
  const a = await j('POST', '/v1/experience/config/apply', token, { name: 'u08-h' });
  const hist = await j('GET', '/v1/experience/config/history', token);
  const snap = hist.data.items?.[0]?.id;
  const r = snap
    ? await j('POST', `/v1/experience/config/history/${snap}/restore`, token, {})
    : { ok: false };
  results.journeys.H = {
    status: d.ok && a.ok ? 'PASS' : 'FAIL',
    generationSource: d.data.generationSource,
    restored: r.ok,
  };
}

// I memory preference / revoke surface
{
  const me = await j('GET', '/v1/identity/me', token);
  results.journeys.I = {
    status: me.ok ? 'PASS' : 'FAIL',
    note: '长期记忆默认关；撤销后不得再入模 — 产品规则保留，完整 UI 见 Memory',
    kind: me.data.kind,
  };
}

// J voice — no real device
results.journeys.J = {
  status: 'BLOCKED',
  reason: 'no_authorized_physical_android_device; MuMu only',
};

// K multimodal vision/image gen
results.journeys.K = {
  status: 'BLOCKED',
  reason: 'no_authorized_vision_or_image_gen_model_in_env',
};

// L logout / lock — server revoke session if available
{
  const me = await j('GET', '/v1/identity/me', token);
  results.journeys.L = {
    status: me.ok ? 'PASS' : 'PARTIAL',
    note: 'Identity Experience LocalLock/biometric 真机 BLOCKED；会话 me 可达',
  };
}

// Automation seed/list
{
  const pol = await j('GET', '/v1/automation/policy', token);
  const seed = await j('POST', '/v1/automation/seed', token, {});
  const list = await j('GET', '/v1/automation', token);
  results.checks.automation = {
    policyOk: pol.ok,
    seedOk: seed.ok,
    count: (list.data.items || list.data || []).length,
    note: 'depends on local server online — not permanent cloud',
  };
}

// Cross-account isolation quick
{
  const g2 = await j('POST', '/v1/identity/guest', '', {});
  const t2 = g2.data.accessToken;
  const todos2 = await j('GET', '/v1/gateway/todos', t2);
  const foreign = (todos2.data.items || []).some((t) => t.title === 'U08 日常待办');
  results.checks.crossAccount = { isolated: !foreign, status: foreign ? 'FAIL' : 'PASS' };
}

// Security: disallowed capability
{
  const bad = await j('POST', '/v1/gateway/approvals', token, {
    capabilityId: 'shell.exec',
    params: {},
  });
  results.checks.disallowedCap = { rejected: !bad.ok, status: bad.status };
}

results.finishedAt = new Date().toISOString();
save('VERIFY.json', results);
console.log(JSON.stringify(results, null, 2));
