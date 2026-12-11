// Mechanical local bundle; preserve source banners and avoid runtime eval/CDNs.
const fs = require('node:fs');
const path = require('node:path');
const dir = path.resolve(__dirname, '../android/app/src/main/assets/living/lumi-engine');
const files = ['strands-core.js','electric-core.js','lumi-state.js','lumi-presets.js','lumi-orb.js','lumi-energy.js','lumi-engine.js'];
const result = '/* Lumi Visual Engine bundle */\n\n' + files.map(name =>
  `/* android/app/src/main/assets/living/lumi-engine/${name} */\n\n` + fs.readFileSync(path.join(dir, name), 'utf8').replace(/\r\n/g, '\n').trimEnd()
).join('\n\n') + '\n';
fs.writeFileSync(path.join(dir, 'lumi-bundle.js'), result);
console.log('Bundled', files.length, 'local sources.');
