// Inspect pinned official source as TEXT, never execute fetched scripts in the app.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require(process.env.LI_PLAYWRIGHT || 'playwright-core');
const commit = 'c58b18c20c0ef0e22a22b01fec3ae2ff59f5d5e3';
const names = ['GlassSurface','FluidGlass','GlassIcons','ReflectiveCard','BorderGlow','MagicBento','SpotlightCard','GlareHover','CardSwap','ScrollStack','TiltedCard','Stack','AnimatedContent','FadeContent','GradualBlur','RippleDistortion','Magnet','ClickSpark','GooeyNav','PillNav','CardNav','StaggeredMenu','Strands','ElectricBorder','AnimatedList','Masonry','Carousel','Stepper','ElasticSlider','SpecularButton','CountUp'];
const out = path.resolve(__dirname, '../docs/liquid-interaction-4.3/evidence/components');
async function get(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'Lumivance-source-audit' }, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw Error(`${response.status} ${url}`);
  return response.text();
}
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const tree = JSON.parse(await get(`https://api.github.com/repos/DavidHDev/react-bits/git/trees/${commit}?recursive=1`));
  const license = await get(`https://raw.githubusercontent.com/DavidHDev/react-bits/${commit}/LICENSE.md`);
  const result = [];
  for (let offset = 0; offset < names.length; offset += 5) {
    result.push(...await Promise.all(names.slice(offset, offset + 5).map(async name => {
      const file = tree.tree.find(x => x.path.startsWith('src/content/') && x.path.endsWith(`/${name}/${name}.jsx`));
      if (!file) return { name, state: 'NOT_FOUND' };
      const url = `https://raw.githubusercontent.com/DavidHDev/react-bits/${commit}/${file.path}`;
      try {
        const source = await get(url);
        const props = source.match(/const \w+ = \(\{([\s\S]{0,3500}?)\}\) =>/)?.[1] || '';
        return { name, url, sha256: crypto.createHash('sha256').update(source).digest('hex'),
          lines: source.split('\n').length, imports: source.split('\n').filter(l => /^import /.test(l)),
          props, usesRAF: /requestAnimationFrame/.test(source), usesWebGL: /WebGL|#version 300|useThree|useFrame/.test(source),
          sourceReadAsText: true, copiedIntoApp: false };
      } catch (e) { return { name, url, state: 'FETCH_FAILED', error: e.message }; }
    })));
  }
  fs.writeFileSync(path.join(out, 'source-inventory.json'), JSON.stringify({ commit, checkedAt: new Date().toISOString(), licenseHeader: license.split('\n')[0], licenseSha256: crypto.createHash('sha256').update(license).digest('hex'), components: result }, null, 2));
  for (const r of result) console.log(r.name, r.state || 'SOURCE_INSPECTED', (r.imports || []).join(' | '));
  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXE });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
    for (const slug of ['glass-surface','spotlight-card','gooey-nav']) {
      try {
        await page.goto(`https://www.reactbits.dev/components/${slug}`, { waitUntil: 'networkidle', timeout: 30000 });
        await page.screenshot({ path: path.join(out, `official-${slug}.png`) });
        console.log('OFFICIAL_PAGE_RENDERED', slug, (await page.title()));
      } catch (e) { console.log('OFFICIAL_VISUAL_BLOCKED', slug, e.message.split('\n')[0]); }
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
