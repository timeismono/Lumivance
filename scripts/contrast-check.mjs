/** P27 WCAG contrast check — mirrors android Contrast.kt / BrandPalette. */
function lin(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}
function L(rgb) {
  const r = (rgb >> 16) & 255;
  const g = (rgb >> 8) & 255;
  const b = rgb & 255;
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function ratio(a, b) {
  const l1 = L(a);
  const l2 = L(b);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

const P = {
  BG_LIGHT: 0xf7f3ec,
  INK_LIGHT: 0x2a2622,
  MUTED_LIGHT: 0x6e675e,
  SURFACE_LIGHT: 0xfffcf7,
  DANGER_LIGHT: 0x9b4a3c,
  BG_DARK: 0x1c1a17,
  INK_DARK: 0xf3eee6,
  MUTED_DARK: 0xa79f94,
  SURFACE_DARK: 0x26221d,
  DANGER_DARK: 0xd9897c,
  HC_BG: 0xfffdf9,
  HC_INK: 0x141210,
};

const checks = [
  ['ink/bg light', ratio(P.INK_LIGHT, P.BG_LIGHT), 4.5],
  ['ink/surface light', ratio(P.INK_LIGHT, P.SURFACE_LIGHT), 4.5],
  ['danger/surface light', ratio(P.DANGER_LIGHT, P.SURFACE_LIGHT), 4.5],
  ['muted/bg light (large)', ratio(P.MUTED_LIGHT, P.BG_LIGHT), 3.0],
  ['ink/bg dark', ratio(P.INK_DARK, P.BG_DARK), 4.5],
  ['ink/surface dark', ratio(P.INK_DARK, P.SURFACE_DARK), 4.5],
  ['danger/surface dark', ratio(P.DANGER_DARK, P.SURFACE_DARK), 4.5],
  ['muted/bg dark (large)', ratio(P.MUTED_DARK, P.BG_DARK), 3.0],
  ['hc ink/bg', ratio(P.HC_INK, P.HC_BG), 4.5],
];

let failed = 0;
for (const [name, value, need] of checks) {
  const ok = value >= need;
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} = ${value.toFixed(2)} (need ≥ ${need})`);
}
if (failed) {
  console.error(`FAILED ${failed}`);
  process.exit(1);
}
console.log('CONTRAST_OK');
