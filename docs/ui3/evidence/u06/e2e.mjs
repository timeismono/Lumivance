import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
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
  if (!res.ok) throw new Error(`${method} ${path} ${res.status} ${text.slice(0, 500)}`);
  return data;
}

function save(name, data) {
  writeFileSync(join(__dirname, name), JSON.stringify(data, null, 2), 'utf8');
}

const guestA = await j('POST', '/v1/identity/guest', '', {});
const tokenA = guestA.accessToken || guestA.tokens?.accessToken;
const guestB = await j('POST', '/v1/identity/guest', '', {});
const tokenB = guestB.accessToken || guestB.tokens?.accessToken;
console.log('spaces', guestA.spaceId, guestB.spaceId);

const policy = await j('GET', '/v1/experience/policy', tokenA);
save('policy.json', policy);
console.log('policy presets', policy.officialPresets?.length);

// Scene 1: Deep Ocean theme
const ocean = await j('POST', '/v1/experience/config/presets/' + encodeURIComponent('Deep Ocean'), tokenA, {});
save('scene1-ocean.json', ocean);
console.log('scene1', ocean.applied?.themePresetId, ocean.applied?.colors?.background);

await j('PUT', '/v1/experience/config/draft', tokenA, {
  colors: {
    ...ocean.applied.colors,
    background: '#0a1824',
    text: '#e8f4fa',
  },
  material: { ...ocean.applied.material, glassOpacity: 0.5, blurStrength: 24 },
  orb: { ...ocean.applied.orb, aurora: 0.55, breath: 0.35 },
});
const applied1 = await j('POST', '/v1/experience/config/apply', tokenA, { name: 'deep-ocean-custom' });
save('scene1-applied.json', applied1);

// Scene 2: Today layout
const cfg = await j('GET', '/v1/experience/config', tokenA);
const today = cfg.applied.layouts.find((l) => l.page === 'today');
const comps = [...(today?.components || [])];
const schedIdx = comps.findIndex((c) => c.type === 'ScheduleTimeline');
if (schedIdx > 0) {
  const [item] = comps.splice(schedIdx, 1);
  comps.splice(1, 0, item);
}
comps.forEach((c) => {
  if (c.type === 'LifeSuggestions') c.hidden = true;
});
comps.push({ id: 'mod-fish', type: 'PersonalModuleEntry', size: 'm', props: { moduleHint: 'fishing' } });
await j('PUT', '/v1/experience/config/draft', tokenA, {
  layouts: cfg.applied.layouts.map((l) =>
    l.page === 'today' ? { page: 'today', components: comps } : l,
  ),
  orb: { ...cfg.applied.orb, sizeScale: 0.75 },
});
const layoutApplied = await j('POST', '/v1/experience/config/apply', tokenA, { name: 'today-layout' });
save('scene2-layout.json', layoutApplied);
console.log('scene2 components', layoutApplied.applied.layouts.find((l) => l.page === 'today')?.components?.map((c) => c.type));

// Scene 3: Life modules
await j('PUT', '/v1/experience/config/draft', tokenA, {
  modulePreferences: {
    ...layoutApplied.applied.modulePreferences,
    pinned: ['wallet', 'family', 'personal.fishing_log'],
    hidden: ['travel'],
    favorites: ['personal.fishing_log'],
  },
});
const life = await j('POST', '/v1/experience/config/apply', tokenA, { name: 'life-space' });
save('scene3-life.json', life);

// Scene 4: AI design (5 classes + ad-hoc)
const designs = [];
const reqs = [
  '把整体界面换成深海蓝色，并提高玻璃透明度。',
  '让首页更简洁，把日程卡片放到最前面。',
  '隐藏我不使用的旅行模块，把钓鱼记录固定到生活页。',
  '减小生命球并降低动画强度。',
  '让软件更适合大字号阅读，提高对比。',
  '把卡片圆角加大一点，导航改成玻璃风格。', // ad-hoc
];
for (const requirement of reqs) {
  const d = await j('POST', '/v1/experience/design', tokenA, { requirement });
  designs.push({
    requirement,
    generationSource: d.generationSource,
    changeCount: d.changes?.length,
    modelPreview: d.modelPreview?.slice?.(0, 200),
    impact: d.impact,
  });
  console.log('design', d.generationSource, requirement.slice(0, 24));
}
save('scene4-ai-design.json', designs);
const confirmDesign = await j('POST', '/v1/experience/config/apply', tokenA, { name: 'ai-design-confirm' });
save('scene4-applied.json', confirmDesign);

// Scene 5: rollback
const hist = await j('GET', '/v1/experience/config/history', tokenA);
save('scene5-history.json', hist);
const snap = hist.items?.[1]?.id || hist.items?.[0]?.id;
const rolled = snap
  ? await j('POST', `/v1/experience/config/history/${snap}/restore`, tokenA, {})
  : { skipped: true };
save('scene5-rollback.json', rolled);
console.log('scene5 restore', rolled.applied?.version);

// Scene 6: theme pack
const pack = await j('GET', '/v1/experience/theme-pack?name=U06Ocean', tokenA);
save('scene6-pack.json', pack);
const bad = {
  pack: {
    ...pack.pack,
    payload: { ...pack.pack.payload, accessToken: 'evil' },
  },
  apply: false,
};
let rejected = null;
try {
  await j('POST', '/v1/experience/theme-pack/import', tokenA, bad);
} catch (e) {
  rejected = String(e.message || e);
}
const previewImport = await j('POST', '/v1/experience/theme-pack/import', tokenA, {
  pack: pack.pack,
  apply: false,
});
const applyImport = await j('POST', '/v1/experience/theme-pack/import', tokenB, {
  pack: pack.pack,
  apply: true,
});
save('scene6-import.json', { rejected, previewImportOk: !!previewImport.config, applyOnB: applyImport.config?.themePresetId });

// Scene 7: account isolation
await j('POST', '/v1/experience/config/presets/' + encodeURIComponent('Minimal'), tokenB, {});
const aCfg = await j('GET', '/v1/experience/config', tokenA);
const bCfg = await j('GET', '/v1/experience/config', tokenB);
save('scene7-isolation.json', {
  a: { spaceId: aCfg.applied.spaceId, theme: aCfg.applied.themePresetId },
  b: { spaceId: bCfg.applied.spaceId, theme: bCfg.applied.themePresetId },
  isolated: aCfg.applied.themePresetId !== bCfg.applied.themePresetId || aCfg.applied.spaceId !== bCfg.applied.spaceId,
});
console.log('scene7', aCfg.applied.themePresetId, bCfg.applied.themePresetId);

// Scene 8: corrupt recover
const recovered = await j('POST', '/v1/experience/config/recover', tokenA, {});
save('scene8-recover.json', recovered);

// Scene 9: safety — hide nav.me rejected by normalize
await j('PUT', '/v1/experience/config/draft', tokenA, {
  navigation: {
    ...recovered.applied.navigation,
    hidden: ['nav.me', 'nav.today', 'nav.life', 'nav.assistant', 'nav.memory'],
  },
});
const unsafe = await j('POST', '/v1/experience/config/apply', tokenA, { name: 'unsafe-nav' });
save('scene9-safety.json', {
  hidden: unsafe.applied.navigation.hidden,
  meProtected: !unsafe.applied.navigation.hidden.includes('nav.me'),
});
console.log('scene9 me protected', !unsafe.applied.navigation.hidden.includes('nav.me'));

// Scene 10: studio module then layout entry (best-effort)
let studio = null;
try {
  studio = await j('POST', '/v1/studio/propose-ai', tokenA, {
    requirement: '私人钓鱼记录，含地点鱼种重量',
  });
  save('scene10-studio.json', {
    generationSource: studio.generationSource,
    candidateId: studio.candidateId,
    displayName: studio.candidate?.displayName,
  });
  if (studio.candidateId) {
    await j('POST', `/v1/studio/candidates/${studio.candidateId}/install-test`, tokenA, {});
  }
  await j('PUT', '/v1/experience/config/draft', tokenA, {
    layouts: unsafe.applied.layouts.map((l) =>
      l.page !== 'today'
        ? l
        : {
            ...l,
            components: [
              ...l.components.filter((c) => c.type !== 'PersonalModuleEntry'),
              {
                id: 'mod-studio',
                type: 'PersonalModuleEntry',
                size: 'm',
                props: { moduleId: studio.candidate?.id },
              },
            ],
          },
    ),
  });
  const s10 = await j('POST', '/v1/experience/config/apply', tokenA, { name: 'studio-on-home' });
  save('scene10-layout.json', s10.applied.layouts.find((l) => l.page === 'today'));
} catch (e) {
  save('scene10-studio.json', { error: String(e.message || e) });
}

const summary = {
  base,
  guestA: guestA.spaceId,
  guestB: guestB.spaceId,
  designs: designs.map((d) => ({
    requirement: d.requirement,
    generationSource: d.generationSource,
  })),
  packSha256: createHash('sha256').update(JSON.stringify(pack.pack?.payload || {})).digest('hex'),
  isolationOk: aCfg.applied.spaceId !== bCfg.applied.spaceId,
  meProtected: !unsafe.applied.navigation.hidden.includes('nav.me'),
  cloudSyncClaimed: false,
  paymentsEnabled: false,
  finishedAt: new Date().toISOString(),
};
save('SUMMARY.json', summary);
console.log('U06 E2E done', summary.finishedAt);
