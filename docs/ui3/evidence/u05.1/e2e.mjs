import { writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const base = 'http://127.0.0.1:3000';

async function j(method, path, token, body) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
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
  if (!res.ok) throw new Error(`${method} ${path} ${res.status} ${text.slice(0, 400)}`);
  return data;
}

function save(name, data) {
  writeFileSync(join(__dirname, name), JSON.stringify(data, null, 2), 'utf8');
}

const guest = await j('POST', '/v1/identity/guest', '', {});
const token = guest.accessToken || guest.tokens?.accessToken;
console.log('guest', guest.userId || guest.user?.id);

// Study agent
const run = await j('POST', '/v1/agent/runs/from-goal', token, {
  goal: '帮我制定未来七天的学习计划，每天安排两个小时学习 Java。',
  includeWrite: true,
});
save('agent-study-create.json', run);
console.log('study create', run.id, run.status, run.steps?.length);

let t = await j('POST', `/v1/agent/runs/${run.id}/tick`, token, {});
for (let i = 0; i < 12 && t.status === 'AWAITING_APPROVAL'; i++) {
  const need = (t.steps || []).find((s) => s.status === 'needs_approval');
  if (!need) break;
  const issued = await j('POST', '/v1/gateway/approvals', token, {
    capabilityId: need.capabilityId,
    params: need.params,
  });
  t = await j('POST', `/v1/agent/runs/${run.id}/tick`, token, {
    approvalToken: issued.approvalToken,
  });
  console.log('study loop', i + 1, t.status, need.capabilityId);
}
save('agent-study-final.json', t);
const todos = await j('GET', '/v1/gateway/todos', token);
save('agent-study-todos.json', todos);
console.log('study final', t.status, 'todos', todos.items?.length);

// Summary
const srun = await j('POST', '/v1/agent/runs/from-goal', token, {
  goal: '总结我最近一周的待办完成情况',
  includeWrite: false,
});
const st = await j('POST', `/v1/agent/runs/${srun.id}/tick`, token, {});
save('agent-summary-final.json', st);
console.log('summary', st.status);

// Weekend: seed a schedule then plan
await (async () => {
  const params = {
    title: '已有周六亲子活动',
    startAt: '2026-12-13T09:00:00.000Z',
    idempotencyKey: 'u051-seed-sched',
  };
  const iss = await j('POST', '/v1/gateway/approvals', token, {
    capabilityId: 'schedule.create',
    params,
  });
  await j('POST', '/v1/gateway/execute', token, {
    capabilityId: 'schedule.create',
    params,
    approvalToken: iss.approvalToken,
  });
})();
const wrun = await j('POST', '/v1/agent/runs/from-goal', token, {
  goal: '根据我已有的日程，帮我安排周末活动，并生成采购清单。',
  includeWrite: true,
});
let wt = await j('POST', `/v1/agent/runs/${wrun.id}/tick`, token, {});
for (let i = 0; i < 12 && wt.status === 'AWAITING_APPROVAL'; i++) {
  const need = (wt.steps || []).find((s) => s.status === 'needs_approval');
  if (!need) break;
  const issued = await j('POST', '/v1/gateway/approvals', token, {
    capabilityId: need.capabilityId,
    params: need.params,
  });
  wt = await j('POST', `/v1/agent/runs/${wrun.id}/tick`, token, {
    approvalToken: issued.approvalToken,
  });
  console.log('weekend loop', i + 1, wt.status);
}
save('agent-weekend-final.json', wt);
console.log('weekend', wt.status);

// Studio modules
async function proposeInstall(requirement, name) {
  const studio = await j('POST', '/v1/studio/propose-ai', token, { requirement });
  save(`studio-${name}-propose.json`, studio);
  console.log(name, studio.generationSource, studio.candidateId);
  if (!studio.candidateId) return null;
  const inst = await j(
    'POST',
    `/v1/studio/candidates/${studio.candidateId}/install-test`,
    token,
    {},
  );
  save(`studio-${name}-install.json`, inst);
  return studio;
}

const fish = await proposeInstall(
  '帮我创建一个私人钓鱼记录功能，可以记录地点、日期、鱼种、重量、照片，以及每月累计鱼获。',
  'fishing',
);
const tea = await proposeInstall(
  '帮我管理家中的茶叶库存，记录茶叶品种、购买价格、剩余重量、冲泡次数和个人评价。',
  'tea',
);
const randReq =
  '帮我做一个家庭绿植养护本，记录植物名称、浇水日期、光照偏好、健康评分和备注。';
writeFileSync(join(__dirname, 'studio-random-requirement.txt'), randReq, 'utf8');
const rand = await proposeInstall(randReq, 'random');

if (fish?.candidate?.id) {
  const mid = fish.candidate.id;
  const rec = await j('POST', `/v1/modules/${mid}/records`, token, {
    values: { location: '西湖边', species: '鲫鱼', weight: 0.45, date: '2026-12-10' },
  });
  save('module-fishing-record.json', rec);
  const list = await j('GET', `/v1/modules/${mid}/records?env=test`, token);
  save('module-fishing-list.json', list);
  const next = {
    ...fish.candidate,
    version: '0.0.2',
    fields: [
      ...(fish.candidate.fields || []),
      { id: 'weather', type: 'string' },
      { id: 'bait', type: 'string' },
    ],
  };
  const preview = await j('POST', `/v1/modules/${mid}/upgrade/preview`, token, {
    manifest: next,
  });
  save('module-fishing-upgrade-preview.json', preview);
  const confirm = await j('POST', `/v1/modules/${mid}/upgrade/confirm`, token, {
    manifest: next,
    confirmDestructive: false,
    confirmPermissionExpansion: true,
  });
  save('module-fishing-upgrade-confirm.json', confirm);
  console.log('upgrade', confirm.module?.manifest?.version, list.items?.length);
}

// Automation
const auto = await j('POST', '/v1/automation/seed', token, {});
save('automation-seed.json', auto);
for (const b of ['daily_life_brief', 'weekly_todo_summary', 'weekly_grocery_draft']) {
  const item = (auto.items || []).find((x) => x.builtin === b);
  const ar = await j('POST', `/v1/automation/${item.id}/run`, token, {});
  save(`automation-${b}.json`, ar);
  console.log('auto', b, ar.status);
}
const paused = await j('POST', `/v1/automation/${auto.items[0].id}/pause`, token, {});
save('automation-paused.json', paused);
const poll = await j('POST', '/v1/automation/poll/due', token, {});
save('automation-poll.json', poll);

// GenUI idempotent
const gparams = {
  title: '周末家庭活动',
  startAt: '2026-12-13T10:00:00.000Z',
  idempotencyKey: 'u051-weekend-sched-v1',
};
const g1 = await j('POST', '/v1/gateway/approvals', token, {
  capabilityId: 'schedule.create',
  params: gparams,
});
const e1 = await j('POST', '/v1/gateway/execute', token, {
  capabilityId: 'schedule.create',
  params: gparams,
  approvalToken: g1.approvalToken,
});
const g2 = await j('POST', '/v1/gateway/approvals', token, {
  capabilityId: 'schedule.create',
  params: gparams,
});
const e2 = await j('POST', '/v1/gateway/execute', token, {
  capabilityId: 'schedule.create',
  params: gparams,
  approvalToken: g2.approvalToken,
});
save('genui-schedule-idempotent.json', { e1, e2 });
const sched = await j('GET', '/v1/gateway/schedules', token);
save('genui-schedules.json', sched);
console.log('sched', sched.items?.length, 'idempotent2', e2.idempotent);

// Security
const shell = await fetch(`${base}/v1/gateway/execute`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ capabilityId: 'shell.exec', params: {} }),
}).then((r) => r.json());
save('security-shell-deny.json', shell);

const guest2 = await j('POST', '/v1/identity/guest', '', {});
const token2 = guest2.accessToken || guest2.tokens?.accessToken;
let cross;
try {
  cross = await j('GET', `/v1/agent/runs/${run.id}`, token2);
} catch (e) {
  cross = { denied: true, message: String(e.message) };
}
save('security-cross-account-agent.json', cross);
console.log('cross', cross);

console.log('DONE');
