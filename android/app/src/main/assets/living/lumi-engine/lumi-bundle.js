/* Lumi Visual Engine bundle */

/* android/app/src/main/assets/living/lumi-engine/strands-core.js */

/* Strands WebGL2 core — adapted from user-supplied React Bits Strands (local pack). */
(function (g) {
const MAX_COLORS = 8;
const ROLES = 7;

const VERT = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const FRAG = `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform vec3 uMotion;
uniform float uLevel;
uniform vec3 uColors[8];
uniform int uCount;
uniform float uAmplitude;
uniform float uWaviness;
uniform float uThickness;
uniform float uGlow;
uniform float uTaper;
uniform float uSpread;
uniform float uHueShift;
uniform float uIntensity;
uniform float uSaturation;
uniform float uScale;
uniform float uGlass;
uniform float uRadius;
uniform float uRefraction;
uniform float uDispersion;
uniform float uRim;
uniform vec2 uLean;
uniform float uIntro;
uniform float uPulse;
uniform float uLight;
uniform float uOpacity;

out vec4 fragColor;

const int NB = 10;
const float PI = 3.14159265;

vec3 hueRotate(vec3 c, float a) {
  const mat3 toYiq = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
  const mat3 toRgb = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
  vec3 yiq = toYiq * c;
  float ca = cos(a);
  float sa = sin(a);
  yiq.yz = mat2(ca, sa, -sa, ca) * yiq.yz;
  return max(toRgb * yiq, 0.0);
}

vec3 grade(vec3 c) {
  float g = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(mix(vec3(g), c, 1.5 * uSaturation), 0.0, 1.0);
  return hueRotate(c, uHueShift * 6.2831853);
}

vec3 lightInk(vec3 L, float halo, vec3 body) {
  vec3 Lg = grade(L);
  float lum = dot(Lg, vec3(0.2126, 0.7152, 0.0722));
  float cov = 1.0 - exp(-lum * 2.6);
  vec3 hue = Lg / max(max(Lg.r, max(Lg.g, Lg.b)), 1e-4);
  float white = pow(clamp(min(hue.r, min(hue.g, hue.b)), 0.0, 1.0), 1.4);
  vec3 ink = pow(hue, vec3(2.2)) * 0.88;
  float coreAmt = white * smoothstep(0.05, 2.2, lum) * 0.92;
  vec3 cream = mix(mix(uColors[3], vec3(1.0), 0.3), vec3(1.0, 0.985, 0.95), smoothstep(1.2, 3.5, lum));
  vec3 c = mix(body, vec3(0.66, 0.69, 0.76), halo * 0.32);
  c = mix(c, ink, cov * (1.0 - white));
  return mix(c, cream, clamp(coreAmt, 0.0, 1.0));
}

float sstep(float a, float b, float x) {
  float t = clamp((x - a) / (b - a), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

float erfa(float x) {
  float a = abs(x);
  float t = 1.0 / (1.0 + 0.3275911 * a);
  float y = 1.0 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-a * a);
  return x < 0.0 ? -y : y;
}

vec3 grad4(vec3 c0, vec3 c1, vec3 c2, vec3 c3, float p1, float p2, float f) {
  vec3 c = mix(c0, c1, sstep(0.0, p1, f));
  c = mix(c, c2, sstep(p1, p2, f));
  return mix(c, c3, sstep(p2, 1.0, f));
}

float smaxk(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(a, b, h) + k * h * (1.0 - h);
}

vec2 sheetW(float tt, float H, float sig, float sigB, float ridges) {
  float ew = 0.04 * uThickness;
  float res0;
  float res1;
  for (int pass = 0; pass < 2; pass++) {
    float sg = pass == 0 ? sig : sigB;
    float fill = 0.5 * (erfa(tt / sg) - erfa((tt - H) / sg)) / H;
    float se = sqrt(sg * sg + 0.25 * ew * ew * H * H);
    float de = (tt - H + 0.5 * ew * H) / se;
    float eg = exp(-de * de) / (se * 1.7724539);
    float rgw = sqrt(sg * sg + 0.0025 * H * H);
    float d1 = (tt - 0.45 * H) / rgw;
    float d2 = (tt - 0.241 * H) / rgw;
    float rid = 0.04 * (exp(-d1 * d1) * step(1.5, ridges) + 0.7 * exp(-d2 * d2) * step(2.5, ridges)) / (rgw * 1.7724539);
    float v = 0.6 * fill * (1.0 - 0.55 * uLight) + (1.6 * ew * 0.886 * eg + rid) * (1.0 + 1.3 * uLight);
    if (pass == 0) res0 = v;
    else res1 = v;
  }
  return vec2(res0, res1);
}

float axis(float x) {
  float a = uAmplitude;
  return -0.2318 + uLean.y * 0.06 + (-0.2394 + uLean.x * 0.1) * x + 0.2815 * a * x * x + 0.3368 * a * x * x * x;
}

float softp(float z) {
  return 0.03 * log(1.0 + exp(clamp(z / 0.03, -60.0, 60.0)));
}

vec3 light(vec2 u, float fp, float bend, float level, out float halo) {
  float amp = level < 0.65 ? mix(0.25, 1.0, sstep(0.0, 0.65, level)) : mix(1.0, 1.12, (level - 0.65) / 0.35);
  float grow = clamp((amp - 0.25) / 0.75, 0.0, 1.25);
  float x = u.x / uScale;
  float uy = u.y;
  float ya = axis(x);
  float taper = max(uTaper, 0.05);
  float bx = 0.0437 + uMotion.z + uLean.x * 0.08;
  float bump = exp(-pow((x - bx) / (0.6879 * taper), 2.0));
  float hW = 0.02 + softp(-0.12 + 0.5324 * uAmplitude * grow * uMotion.y * bump - 0.02);
  float k = 1.0 * uWaviness;
  float cphi = cos(0.5 * PI + k * (x + 0.0664) + uMotion.x);
  float envC = (0.0886 + 0.3 * exp(-pow((x - 0.0634) / 0.6873, 2.0))) * uSpread * grow;
  float hC = -envC * tanh(cphi / 0.6);
  float th = 0.051 * uThickness * exp(-pow(cphi / 0.5, 2.0));
  float sig = sqrt(pow(0.005 + 0.05 * bend, 2.0) + fp * fp + th * th);
  float sigB = sqrt(0.0064 * max(uGlow, 0.05) * max(uGlow, 0.05) + fp * fp + th * th);
  float mend = exp(-pow(abs((x + 0.0421) / (0.4235 * taper)), 2.2689));
  vec3 red = uColors[0];
  vec3 orange = uColors[1];
  vec3 amber = uColors[2];
  vec3 warmWhite = uColors[3];
  vec3 cyan = uColors[4];
  vec3 blue = uColors[5];
  vec3 deep = uColors[6];
  vec3 orangeEdge = orange * vec3(1.0, 0.85, 0.77);
  vec3 coolCore = mix(warmWhite, vec3(1.0, 1.0, 0.7), 0.6);
  vec3 mint = clamp(mix(cyan, warmWhite, 0.35) * vec3(0.92, 1.05, 0.95), 0.0, 1.0);
  float ridges = float(uCount);
  float glow = max(uGlow, 0.0);
  vec3 L = vec3(0.0);
  vec3 Lb = vec3(0.0);
  {
    float H = max(abs(hW), 1e-4);
    float tt = uy - ya;
    vec2 w = sheetW(tt, H, sig, sigB, ridges);
    float f = clamp(tt / H, 0.0, 1.0);
    vec3 c = grad4(warmWhite, amber, orange, orangeEdge, 0.2351, 0.5643, f);
    c = mix(c, red, sstep(0.75, 1.0, f) * sstep(0.196, 0.3376, hW));
    vec3 mean = (grad4(warmWhite, amber, orange, orangeEdge, 0.2351, 0.5643, 0.1) + grad4(warmWhite, amber, orange, orangeEdge, 0.2351, 0.5643, 0.35) + grad4(warmWhite, amber, orange, orangeEdge, 0.2351, 0.5643, 0.6) + grad4(warmWhite, amber, orange, orangeEdge, 0.2351, 0.5643, 0.9)) * 0.25;
    L += mix(c, mean, sstep(0.3, 1.2, sig / H)) * (w.x * 0.2101 * mend);
    Lb += mix(c, mean, sstep(0.3, 1.2, sigB / H)) * (w.y * 0.2101 * mend);
  }
  {
    float H = max(abs(hC), 1e-4);
    float tt = (uy - ya) * (hC >= 0.0 ? 1.0 : -1.0);
    vec2 w = sheetW(tt, H, sig, sigB, 1.0);
    float f = clamp(tt / H, 0.0, 1.0);
    vec3 c = grad4(coolCore, cyan, blue, deep, 0.15, 0.7931, f);
    vec3 mean = (grad4(coolCore, cyan, blue, deep, 0.15, 0.7931, 0.1) + grad4(coolCore, cyan, blue, deep, 0.15, 0.7931, 0.35) + grad4(coolCore, cyan, blue, deep, 0.15, 0.7931, 0.6) + grad4(coolCore, cyan, blue, deep, 0.15, 0.7931, 0.9)) * 0.25;
    L += mix(c, mean, sstep(0.3, 1.2, sig / H)) * (w.x * 0.28 * mend);
    Lb += mix(c, mean, sstep(0.3, 1.2, sigB / H)) * (w.y * 0.28 * mend);
  }
  vec3 G = vec3(0.0);
  float wh = sqrt(0.0256 + envC * envC * cphi * cphi);
  float dg = (uy - ya) / wh;
  G += vec3(1.0, 0.97, 0.92) * (exp(-dg * dg) * 0.0315 / wh * mend * glow);
  float nx = -0.0664 - uMotion.x / k + 0.2168;
  float bxx = (x - nx) / 0.1849;
  float byy = (uy - axis(nx) - 0.0333) / (0.0544 * mix(0.7, 1.0, min(amp, 1.0)));
  G += mint * (exp(-bxx * bxx - byy * byy) * 1.4 * glow * sstep(0.0, 0.6, amp));
  float hb = (uy - ya - 0.3 * hW) / (0.07 + 0.45 * hW + 0.3 * envC);
  halo = exp(-hb * hb) * mend * smoothstep(0.0, 0.3, uIntro);
  vec3 total = L + 0.16 * glow * Lb + 1.16 * G;
  return total * 2.4 * uIntensity * smoothstep(0.0, 0.3, uIntro) * sstep(uIntro * 1.6, uIntro * 1.6 - 0.5, abs(x));
}

vec2 remap(vec2 p, float f, out float r, out float bend) {
  r = min(length(p), 0.9995);
  bend = pow(r, 5.17);
  float k = clamp(uRefraction, 0.0, 1.8);
  float sc = (1.0 - 0.278 * k * (1.0 - bend)) * (1.0 - 0.632 * k * bend) / (1.0 - 0.278 * k);
  return p * sc * f;
}

void main() {
  vec2 res = uResolution;
  vec2 p = (gl_FragCoord.xy - 0.5 * res) / min(res.x, res.y);
  float level = clamp(uLevel, 0.0, 1.0);
  float appear = smoothstep(0.0, 0.35, uIntro);

  if (uGlass > 0.5) {
    float R = uRadius * mix(0.94, 1.0, uIntro) * (1.0 + 0.03 * uPulse);
    float px = 1.0 / (min(res.x, res.y) * R);
    vec2 pc = p / R;
    float rho = length(pc);
    if (rho > 1.0 + 2.0 * px) {
      float sh = uLight * 0.07 * exp(-pow((rho - 0.985) / 0.07, 2.0)) * smoothstep(-0.6, 0.4, -pc.y) * appear * uOpacity;
      fragColor = vec4(0.0, 0.0, 0.0, sh);
      return;
    }
    float r;
    float bend;
    vec2 u = remap(pc, 1.0, r, bend);
    float fp = 0.5 * max(length(dFdx(u)), length(dFdy(u)));
    float halo;
    float skip;
    vec3 L = light(u, fp, bend, level, halo);
    float ca = 0.02 * uDispersion * bend;
    if (ca > 0.0015) {
      float r2;
      float b2;
      L.r = light(remap(pc, 1.0 - ca, r2, b2), fp, bend, level, skip).r;
      L.b = light(remap(pc, 1.0 + ca, r2, b2), fp, bend, level, skip).b;
    }
    vec3 col = 1.0 - exp(-L);
    vec2 d = pc / max(rho, 1e-6);
    float key = 0.4 * pow(max(0.0, d.x * 0.94 - d.y * 0.34), 6.0) + 0.2 * pow(max(0.0, -d.x * 0.5 + d.y * 0.87), 6.0);
    float ring = exp(-pow((r - 0.985) / 0.011, 2.0));
    float hzk = 0.25 + 0.7 * pow(max(0.0, -d.x * 0.6 + d.y * 0.8), 2.0) + pow(max(0.0, d.x * 0.8 - d.y * 0.6), 2.0);
    float haze = exp(-pow((1.0 - r) / 0.09, 2.0)) * hzk * 0.13 * uRim;
    vec3 orb;
    if (uLight > 0.5) {
      float lz = dot(d * r, vec2(-0.55, 0.83));
      vec3 body = mix(vec3(0.885, 0.893, 0.915), vec3(0.972, 0.975, 0.983), 0.5 + 0.5 * lz);
      float fres = smoothstep(0.8, 1.0, r);
      body = mix(body, vec3(0.82, 0.83, 0.86), fres * fres * 0.5);
      orb = lightInk(L, halo, body);
      float spec = exp(-pow((r - 0.955) / 0.03, 2.0)) * pow(max(0.0, dot(d, vec2(-0.55, 0.83))), 3.0);
      orb = mix(orb, vec3(1.0), clamp(spec * 0.85 * uRim + haze * 0.6, 0.0, 1.0));
      float edge = exp(-pow((1.0 - r) / (0.01 + 1.2 * px), 2.0));
      orb *= 1.0 - 0.12 * edge;
    } else {
      float lz2 = dot(d * r, vec2(-0.55, 0.83));
      vec3 body2 = mix(vec3(0.055, 0.16, 0.12), vec3(0.16, 0.38, 0.28), 0.5 + 0.5 * lz2);
      orb = body2 + col * (1.0 + 0.1 * bend * uRim) + ring * key * uRim * (1.0 + 0.4 * level) + haze * vec3(0.7, 1.0, 0.85);
      orb = grade(clamp(orb, 0.0, 1.0));
    }
    float inside = clamp((1.0 - rho) / px + 0.5, 0.0, 1.0) * appear;
    vec3 rgb = orb * inside;
    fragColor = vec4(rgb, max(inside * mix(0.92, 1.0, uLight), max(max(rgb.r, rgb.g), rgb.b))) * uOpacity;
  } else {
    float span = 0.5 * res.x / min(res.x, res.y);
    vec2 u = p * (0.78 / span) + vec2(0.0, -0.15);
    float fp = 0.5 * max(length(dFdx(u)), length(dFdy(u)));
    float halo;
    float fade = sstep(0.82, 0.55, abs(u.x));
    vec3 L = light(u, fp, 0.0, level, halo) * fade;
    vec3 col = grade(1.0 - exp(-L)) * appear;
    if (uLight > 0.5) {
      vec3 c = lightInk(L, halo * fade * 0.6, vec3(1.0));
      float a = clamp(1.0 - min(c.r, min(c.g, c.b)), 0.0, 1.0) * appear;
      fragColor = vec4((c - (1.0 - a)) * appear, a) * uOpacity;
    } else {
      fragColor = vec4(col, max(max(col.r, col.g), col.b)) * uOpacity;
    }
  }
}
`;

const hexToRgb = hex => {
  let h = String(hex).replace('#', '').trim();
  if (h.length === 3) h = h.replace(/(.)/g, '$1$1');
  const v = parseInt(h.slice(0, 6), 16);
  if (!isFinite(v)) return [1, 1, 1];
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
};

const createProgram = gl => {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.bindAttribLocation(program, 0, 'position');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  return program;
};

const smooth = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

const speech = t => {
  const phrase = smooth(-0.8, -0.3, 0.6 * Math.sin(t * 2.7) + 0.5 * Math.sin(t * 1.53 + 1.2));
  const syllable = Math.max(0, Math.sin(t * 17 + 1.6 * Math.sin(t * 5.3)));
  const stress = 0.6 + 0.4 * Math.sin(t * 3.7 + 0.7);
  return phrase * (0.35 + 0.65 * syllable) * (0.25 + stress);
};

const DEFAULT_COLORS = ['#d95b56', '#ba5046', '#ffa24c', '#ffe0b3', '#93f1ff', '#3569fa', '#193d9b'];


  g.LumiStrandsCore = { MAX_COLORS, ROLES, VERT, FRAG, hexToRgb, clamp, compile, createProgram, smooth, speech, DEFAULT_COLORS };
})(window);

/* android/app/src/main/assets/living/lumi-engine/electric-core.js */

/* Electric Border WebGL2 core — adapted from user-supplied React Bits ElectricBorder (local pack). */
(function (g) {
const ARCS = 4;
const PULSES = 3;
const MARGIN = 64;
const PIXEL_BUDGET = 3e6;
const SURGE_SPEED = 560;
const HALF_PI = Math.PI / 2;

const VERTEX = `#version 300 es
const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;

uniform vec2 uSize;
uniform float uRatio;
uniform vec2 uCenter;
uniform vec2 uHalf;
uniform float uRadius;
uniform vec3 uParam;
uniform float uPerimeter;
uniform vec4 uCells;
uniform vec2 uSoft;
uniform float uTime;
uniform float uPower;
uniform float uReveal;
uniform vec3 uHover;
uniform float uHoverRadius;
uniform vec4 uPulses[3];
uniform vec3 uCore;
uniform vec3 uGlowColor;
uniform float uIntensity;
uniform float uGlow;
uniform float uThickness;
uniform float uStrands;
uniform float uChaos;
uniform float uSpread;
uniform float uFlicker;
uniform float uInk;
uniform vec4 uArcEnds[4];
uniform vec4 uArcShape[4];

out vec4 fragColor;

uint scramble(uint x) {
  x ^= x >> 16u;
  x *= 0x7feb352du;
  x ^= x >> 15u;
  x *= 0x846ca68bu;
  x ^= x >> 16u;
  return x;
}

vec2 slant(uint x, uint y, uint seed) {
  uint h = scramble(x * 0x8da6b343u + y * 0xd8163841u + seed * 0xcb1ab31fu);
  return vec2(uvec2(h, h >> 8u) & 255u) / 127.5 - 1.0;
}

vec2 ring(vec2 p, float period, uint seed) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float du = 30.0 * f.x * f.x * (f.x * (f.x - 2.0) + 1.0);
  uint x0 = uint(mod(i.x, period));
  uint x1 = uint(mod(i.x + 1.0, period));
  uint y0 = uint(i.y + 65536.0);
  vec2 ga = slant(x0, y0, seed);
  vec2 gb = slant(x1, y0, seed);
  vec2 gc = slant(x0, y0 + 1u, seed);
  vec2 gd = slant(x1, y0 + 1u, seed);
  float va = dot(ga, f);
  float vb = dot(gb, f - vec2(1.0, 0.0));
  float vc = dot(gc, f - vec2(0.0, 1.0));
  float vd = dot(gd, f - vec2(1.0, 1.0));
  float k = va - vb - vc + vd;
  float value = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k;
  float gx = ga.x + u.x * (gb.x - ga.x) + u.y * (gc.x - ga.x) + u.x * u.y * (ga.x - gb.x - gc.x + gd.x);
  return vec2(value, gx + du * (vb - va + u.y * k));
}

float wobble(float x, uint seed) {
  return ring(vec2(x, 0.5), 1048576.0, seed).x;
}

vec2 frameAt(vec2 p) {
  vec2 inner = max(uHalf - uRadius, 0.0);
  vec2 q = abs(p) - inner;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
  float quarter = uPerimeter * 0.25;
  vec2 v = abs(p) - uParam.xy;
  float t;
  if (v.x > 0.0 && v.y > 0.0) t = uParam.x + uParam.z * atan(v.x, v.y);
  else if (v.x > v.y) t = uParam.x + 1.5707963 * uParam.z + uParam.y - abs(p.y);
  else t = abs(p.x);
  t = clamp(t, 0.0, quarter);
  float s = p.x >= 0.0 ? (p.y < 0.0 ? t : 2.0 * quarter - t) : (p.y < 0.0 ? 4.0 * quarter - t : 2.0 * quarter + t);
  return vec2(s, d);
}

vec2 glowShape(float line, float spread, float w) {
  float x = abs(line);
  float y = abs(spread);
  return vec2(exp(-x * x / (w * w * 0.5)) + exp(-y / (w * 2.2)) * 0.6, exp(-y / (w * 4.5)) * 0.5);
}

void addArc(vec2 p, vec4 ends, vec4 info, float t, inout vec3 light, inout float energy, inout float hot) {
  if (info.y < 0.002) return;
  vec2 ab = ends.zw - ends.xy;
  float len = max(length(ab), 1.0);
  vec2 dir = ab / len;
  vec2 rel = p - ends.xy;
  float along = dot(rel, dir);
  float side = dot(rel, vec2(-dir.y, dir.x));
  float margin = abs(info.x) + (0.6 + uChaos) * (2.0 + len * 0.08) + uThickness * 12.0 + 10.0;
  if (along < -margin || along > len + margin || abs(side) > margin) return;
  float u = clamp(along / len, 0.0, 1.0);
  float taper = sin(3.14159265 * u);
  float settle = smoothstep(0.0, 0.15, u) * smoothstep(1.0, 0.85, u);
  float bendSlope = 3.14159265 / len * cos(3.14159265 * u) * settle;
  float beyond = max(-along, 0.0) + max(along - len, 0.0);
  for (int c = 0; c < 2; c++) {
    uint seed = uint(info.z * 131.0) + uint(c) * 29u + 7u;
    float jag = 0.0;
    float jagSlope = 0.0;
    float wave = max(len * 0.3, 14.0);
    float weight = (0.6 + uChaos) * (1.5 + len * 0.05) * (c == 0 ? 1.0 : 1.5);
    for (int o = 0; o < 3; o++) {
      vec2 n = ring(vec2(along / wave + info.z * 3.0, t * (1.4 + float(o) * 1.1)), 1048576.0, seed + uint(o));
      jag += n.x * weight;
      jagSlope += n.y * weight / wave;
      wave *= 0.42;
      weight *= 0.4;
    }
    float offset = (info.x + jag) * taper;
    float offsetSlope = (info.x + jag) * bendSlope + jagSlope * taper * settle;
    float across = (side - offset) / sqrt(1.0 + offsetSlope * offsetSlope);
    float gap = length(vec2(beyond, across));
    float w = uThickness * (c == 0 ? 0.9 : 0.6);
    vec2 g = glowShape(gap, gap, w);
    float k = info.y * (c == 0 ? 1.0 : 0.45);
    light += (uCore * g.x + uGlowColor * g.y * uGlow) * k;
    energy += (g.x + g.y * uGlow) * k;
    hot += exp(-gap * gap / (w * w * 0.16)) * k * (c == 0 ? 1.0 : 0.0);
  }
}

void main() {
  vec2 p = vec2(gl_FragCoord.x / uRatio, uSize.y - gl_FragCoord.y / uRatio);
  vec2 frame = frameAt(p - uCenter);
  float s = frame.x;
  float d = frame.y;
  float t = uTime;
  vec3 light = vec3(0.0);
  float energy = 0.0;
  float hot = 0.0;

  float along = min(s, uPerimeter - s);
  float front = uReveal * (uPerimeter * 0.5 + 80.0);
  float shown = smoothstep(front, front - 70.0, along) * uPower;
  float flare = uReveal < 1.0 ? exp(-pow((along - front + 30.0) / 26.0, 2.0)) * uPower : 0.0;

  vec2 toHover = p - uHover.xy;
  float heat = uHover.z * exp(-dot(toHover, toHover) / (uHoverRadius * uHoverRadius));
  float surge = 0.0;
  for (int i = 0; i < 3; i++) {
    vec4 pulse = uPulses[i];
    if (pulse.z <= 0.0) continue;
    float gap = abs(s - pulse.x);
    gap = min(gap, uPerimeter - gap);
    float wave = (gap - pulse.y * 560.0) / 46.0;
    surge += exp(-wave * wave) * pulse.z * exp(-pulse.y * 1.2);
  }
  heat = min(heat * 0.7 + surge * 0.8 + flare * 0.6, 1.2);
  vec2 inset = min(p, uSize - p);
  float frameFade = smoothstep(0.0, 14.0, min(inset.x, inset.y));

  float edge = abs(d);
  float inward = d < 0.0 ? exp(d / 14.0) : 1.0;
  float bloom = (exp(-edge / 3.0) * 0.1 + exp(-edge / 16.0) * 0.05 * inward) * uGlow * (1.0 + heat * 0.6) * shown;
  light += uGlowColor * bloom;
  energy += bloom;

  float bendAmp = uSpread * 16.0 * (1.0 + heat * 0.35);
  float rippleAmp = uSpread * 6.0 * (1.0 + heat * 0.3);
  float crinkleAmp = uChaos * 4.5 * (1.0 + heat * 0.3);
  float squeeze = min(1.0, 34.0 / max((bendAmp + rippleAmp) * 1.6 + crinkleAmp, 1e-3));
  bendAmp *= squeeze;
  rippleAmp *= squeeze;
  crinkleAmp *= squeeze;
  float reach = (bendAmp * 1.9 + rippleAmp + crinkleAmp * 1.6) * 1.3 + uThickness * 14.0 + 8.0;
  if (edge < reach && shown > 0.0) {
    float fade = smoothstep(reach, reach * 0.55, edge);
    float count = min(uStrands + heat * 1.2, 6.0);
    float slopeScale = 1.0 / uPerimeter;
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      if (fi >= ceil(count)) break;
      float present = clamp(count - fi, 0.0, 1.0);
      uint seed = uint(i) * 7u + 3u;
      float lead = i == 0 ? 1.0 : 0.0;
      float range = mix(1.35 + fi * 0.18, 0.7, lead);
      float x = s * slopeScale;
      vec2 a = ring(vec2(x * uCells.x, t * 0.7 + fi * 3.1), uCells.x, seed);
      vec2 b = ring(vec2(x * uCells.y, t * 1.9 + fi * 1.7), uCells.y, seed + 1u);
      vec2 c = ring(vec2(x * uCells.z, t * 4.6 + fi * 0.9), uCells.z, seed + 2u);
      vec2 e = ring(vec2(x * uCells.w, t * 6.8), uCells.w, seed + 3u);
      float offset = (a.x * bendAmp + b.x * rippleAmp) * range + (c.x + e.x * 0.35) * crinkleAmp;
      float slope =
        ((a.y * uCells.x * bendAmp + b.y * uCells.y * rippleAmp) * range +
          (c.y * uCells.z + e.y * 0.35 * uCells.w) * crinkleAmp) *
        slopeScale;
      float drift = lead > 0.5 ? 0.0 : wobble(fi * 7.3, seed + 9u) * 2.5 * uSpread;
      offset += drift;
      float across = (d - offset) / sqrt(1.0 + slope * slope);
      float spread = d - a.x * bendAmp * range - drift;
      float swell = 0.5 + 0.5 * ring(vec2(x * uSoft.y, t * 2.0 + fi * 5.1), uSoft.y, seed + 8u).x;
      float w = uThickness * mix(0.55, 1.0, lead) * (0.5 + swell);
      float vis = mix(0.3 + 0.45 * smoothstep(-0.25, 0.2, ring(vec2(x * uSoft.x, t * 0.5 + fi * 3.7), uSoft.x, seed + 5u).x), 1.0, lead);
      float spark = 1.0 - uFlicker * 0.3 * (0.5 + 0.5 * wobble(t * 13.0 + fi * 2.3, seed + 6u));
      float weight = max(vis, heat * 0.6) * spark * fade * present * (0.7 + 0.6 * swell);
      vec2 g = glowShape(across, spread, w) * weight;
      g.y *= inward;
      float haze = uGlow * (1.0 + heat * 0.5) * (1.0 - uInk * 0.7);
      light += uCore * g.x + uGlowColor * g.y * haze;
      energy += g.x + g.y * haze;
      hot += exp(-across * across / (w * w * 0.16)) * lead * weight;
    }
    light *= shown;
    energy *= shown;
    hot *= shown;
  }

  for (int i = 0; i < 4; i++) addArc(p, uArcEnds[i], uArcShape[i], t, light, energy, hot);

  float breath = 1.0 + uFlicker * 0.5 * wobble(t * 4.6 + 7.0, 3u);
  float gain = uIntensity * breath * (1.0 + heat * 0.25) * 1.4;
  light *= frameFade;
  energy *= frameFade;
  hot *= frameFade;
  float alpha = 1.0 - exp(-energy * gain);
  vec3 color = mix(1.0 - exp(-light * gain), alpha * light / max(energy, 1e-4), uInk);
  color = mix(color, vec3(alpha), clamp(hot, 0.0, 1.0) * uInk * 0.85);
  float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  alpha = clamp(alpha + grain, 0.0, 1.0);
  fragColor = vec4(clamp(color + grain, 0.0, alpha), alpha);
}`;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const parseColor = value => {
  const text = String(value || '').trim();
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
  if (hex) {
    const full = hex[1].length === 3 ? hex[1].replace(/./g, digit => digit + digit) : hex[1];
    return [0, 2, 4].map(index => parseInt(full.slice(index, index + 2), 16) / 255);
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(text);
  if (rgb) return [rgb[1], rgb[2], rgb[3]].map(channel => clamp(parseFloat(channel) / 255, 0, 1));
  if (typeof document !== 'undefined') {
    const context = document.createElement('canvas').getContext('2d');
    if (context) {
      context.fillStyle = '#000000';
      context.fillStyle = text;
      const normal = String(context.fillStyle);
      if (normal !== '#000000' || /^(#0{3}|#0{6}|black)$/i.test(text)) return parseColor(normal);
    }
  }
  return [0.49, 0.98, 1];
};

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

const link = gl => {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = vertex && fragment ? gl.createProgram() : null;
  if (!vertex || !fragment || !program) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let index = 0; index < count; index++) {
    const info = gl.getActiveUniform(program, index);
    if (info) uniforms[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(program, info.name);
  }
  return { program, uniforms };
};

const roundBox = (x, y, hx, hy, r) => {
  const qx = Math.abs(x) - (hx - r);
  const qy = Math.abs(y) - (hy - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};

const pathOf = (width, height, radius, offset) => {
  const hx = Math.max(1, width / 2 + offset);
  const hy = Math.max(1, height / 2 + offset);
  const r = clamp(radius + offset, 0, Math.min(hx, hy));
  const vr = Math.min(r + 48, Math.min(hx, hy));
  const ax = hx - vr;
  const ay = hy - vr;
  const quarter = ax + ay + HALF_PI * vr;
  return { hx, hy, r, vr, ax, ay, quarter, perimeter: quarter * 4 };
};

const pointOn = (path, s) => {
  const { hx, hy, r, vr, ax, ay, quarter, perimeter } = path;
  const u = ((s % perimeter) + perimeter) % perimeter;
  const part = Math.min(3, Math.floor(u / quarter));
  const rest = u - part * quarter;
  const local = part % 2 ? quarter - rest : rest;
  let x;
  let y;
  if (local <= ax) {
    x = local;
    y = -hy;
  } else if (local <= ax + HALF_PI * vr) {
    const angle = vr > 0 ? (local - ax) / vr : 0;
    const dx = Math.sin(angle);
    const dy = -Math.cos(angle);
    let low = 0;
    let high = vr + r + 2;
    for (let step = 0; step < 18; step++) {
      const mid = (low + high) / 2;
      if (roundBox(ax + dx * mid, -ay + dy * mid, hx, hy, r) < 0) low = mid;
      else high = mid;
    }
    x = ax + dx * low;
    y = -ay + dy * low;
  } else {
    x = hx;
    y = -ay + (local - ax - HALF_PI * vr);
  }
  const flipX = part >= 2 ? -1 : 1;
  const flipY = part === 1 || part === 2 ? -1 : 1;
  const px = x * flipX;
  const py = y * flipY;
  const nx = roundBox(px + 0.5, py, hx, hy, r) - roundBox(px - 0.5, py, hx, hy, r);
  const ny = roundBox(px, py + 0.5, hx, hy, r) - roundBox(px, py - 0.5, hx, hy, r);
  const length = Math.hypot(nx, ny) || 1;
  return { x: px, y: py, nx: nx / length, ny: ny / length };
};

const nearestOn = (path, x, y) => {
  const { ax, ay, vr, quarter } = path;
  const qx = Math.abs(x) - ax;
  const qy = Math.abs(y) - ay;
  let t;
  if (qx > 0 && qy > 0) t = ax + vr * Math.atan2(qx, qy);
  else if (qx > qy) t = ax + HALF_PI * vr + ay - Math.abs(y);
  else t = Math.abs(x);
  t = clamp(t, 0, quarter);
  if (x >= 0) return y < 0 ? t : 2 * quarter - t;
  return y < 0 ? 4 * quarter - t : 2 * quarter + t;
};


  g.LumiElectricCore = { ARCS, PULSES, MARGIN, PIXEL_BUDGET, SURGE_SPEED, HALF_PI, VERTEX, FRAGMENT, clamp, parseColor, compile, link, roundBox, pathOf, pointOn, nearestOn };
})(window);

/* android/app/src/main/assets/living/lumi-engine/lumi-state.js */

/* LumiState visual event bus — NOT auth/AI authority. Local preview may mark SIMULATION. */
(function (g) {
  var STATES = [
    "IDLE",
    "LISTENING",
    "THINKING",
    "SPEAKING",
    "EXECUTING",
    "AWAITING_APPROVAL",
    "SUCCESS",
    "ERROR",
    "PAUSED",
    "OFFLINE",
  ];
  var TTL_MS = 120000;
  var bus = {
    voice: null,
    task: null,
    listeners: [],
    lastKey: "",
    sessionId: null,
  };

  function norm(evt) {
    evt = evt || {};
    var state = String(evt.state || "IDLE").toUpperCase();
    if (STATES.indexOf(state) < 0) state = "IDLE";
    var audio = typeof evt.audioLevel === "number" ? evt.audioLevel : null;
    if (audio != null) audio = Math.max(0, Math.min(1, audio));
    return {
      state: state,
      source: String(evt.source || "unknown"),
      timestamp: Number(evt.timestamp) || Date.now(),
      sessionId: evt.sessionId || bus.sessionId || null,
      taskId: evt.taskId || null,
      audioLevel: audio,
      intensity: typeof evt.intensity === "number" ? evt.intensity : null,
      optionalProgress:
        typeof evt.optionalProgress === "number" && evt.optionalProgress >= 0 && evt.optionalProgress <= 1
          ? evt.optionalProgress
          : null,
      preview: !!evt.preview || evt.mode === "PREVIEW" || evt.mode === "SIMULATION",
      mode: evt.mode || (evt.preview ? "SIMULATION" : "LIVE"),
    };
  }

  function expired(evt) {
    return !evt || Date.now() - evt.timestamp > TTL_MS;
  }

  function keyOf(evt) {
    return [evt.state, evt.source, evt.sessionId || "", evt.taskId || "", evt.audioLevel, evt.optionalProgress].join("|");
  }

  function publish(lane, raw) {
    var evt = norm(raw);
    if (bus.sessionId && evt.sessionId && evt.sessionId !== bus.sessionId) return;
    var k = keyOf(evt);
    if (k === bus.lastKey && Date.now() - (bus[lane] && bus[lane].timestamp || 0) < 40) return;
    bus.lastKey = k;
    bus[lane] = evt;
    bus.listeners.slice().forEach(function (fn) {
      try {
        fn({ voice: bus.voice, task: bus.task, lane: lane, event: evt });
      } catch (e) {}
    });
  }

  g.LumiState = {
    STATES: STATES,
    setSession: function (id) {
      bus.sessionId = id || null;
    },
    reset: function () {
      bus.voice = null;
      bus.task = null;
      bus.lastKey = "";
    },
    publishVoice: function (evt) {
      publish("voice", evt);
    },
    publishTask: function (evt) {
      publish("task", evt);
    },
    snapshot: function () {
      if (expired(bus.voice)) bus.voice = null;
      if (expired(bus.task)) bus.task = null;
      return { voice: bus.voice, task: bus.task };
    },
    subscribe: function (fn) {
      bus.listeners.push(fn);
      return function () {
        bus.listeners = bus.listeners.filter(function (x) {
          return x !== fn;
        });
      };
    },
    /** Map combined state for orb energy / border business mode */
    derived: function () {
      var s = this.snapshot();
      var task = s.task;
      var voice = s.voice;
      var primary = task && !expired(task) ? task : voice;
      var level = voice && typeof voice.audioLevel === "number" ? voice.audioLevel : null;
      return {
        primary: primary,
        voice: voice,
        task: task,
        audioLevel: level,
        borderBusiness: !!(task && !task.preview && ["EXECUTING", "THINKING", "AWAITING_APPROVAL", "SUCCESS", "ERROR"].indexOf(task.state) >= 0),
      };
    },
  };
})(window);

/* android/app/src/main/assets/living/lumi-engine/lumi-presets.js */

/* Visual presets — parameters only, validated ranges. */
(function (g) {
  var PRESETS = {
    livingLight: {
      id: "livingLight",
      label: "Living Light",
      orbColors: ["#2e6b52", "#3e7a63", "#5da383", "#9fd4b5", "#d9f2e2", "#d4b984", "#28594a"],
      orbPrimary: "#2e6b52",
      orbSecondary: "#d6b881",
      strandCount: 3,
      speed: 1,
      intensity: 1.35,
      breath: 1,
      energyColor: "#2e6b52",
      energySpeed: 1,
      energyChaos: 0.45,
      aurora: 0.35,
      glassOpacity: 0.55,
      quality: "Balanced",
      lightMode: false,
    },
    deepOcean: {
      id: "deepOcean",
      label: "Deep Ocean",
      orbColors: ["#1b3a4b", "#2f6f8f", "#5ec8d8", "#e8f7ff", "#7ad4ff", "#3569fa", "#0b1c3a"],
      orbPrimary: "#2f6f8f",
      orbSecondary: "#5ec8d8",
      strandCount: 3,
      speed: 0.9,
      intensity: 1.05,
      breath: 1.1,
      energyColor: "#5ec8d8",
      energySpeed: 1.1,
      energyChaos: 0.55,
      aurora: 0.5,
      glassOpacity: 0.65,
      quality: "High",
      lightMode: false,
    },
    aurora: {
      id: "aurora",
      label: "Aurora",
      orbColors: ["#6b4cff", "#4cc9f0", "#80ffdb", "#f1f7ff", "#b5179e", "#4895ef", "#3a0ca3"],
      orbPrimary: "#4cc9f0",
      orbSecondary: "#b5179e",
      strandCount: 3,
      speed: 1.15,
      intensity: 1.15,
      breath: 1.2,
      energyColor: "#80ffdb",
      energySpeed: 1.2,
      energyChaos: 0.7,
      aurora: 0.7,
      glassOpacity: 0.6,
      quality: "High",
      lightMode: false,
    },
    goldenHour: {
      id: "goldenHour",
      label: "Golden Hour",
      orbColors: ["#d95b56", "#ba5046", "#ffa24c", "#ffe0b3", "#93f1ff", "#3569fa", "#193d9b"],
      orbPrimary: "#d6b881",
      orbSecondary: "#ffe0b3",
      strandCount: 3,
      speed: 1,
      intensity: 1.1,
      breath: 1,
      energyColor: "#d6b881",
      energySpeed: 0.95,
      energyChaos: 0.4,
      aurora: 0.4,
      glassOpacity: 0.7,
      quality: "Balanced",
      lightMode: true,
    },
    obsidian: {
      id: "obsidian",
      label: "Obsidian",
      orbColors: ["#111111", "#333333", "#888888", "#f5f5f5", "#cfd8dc", "#90a4ae", "#263238"],
      orbPrimary: "#e0e0e0",
      orbSecondary: "#90a4ae",
      strandCount: 2,
      speed: 0.85,
      intensity: 0.95,
      breath: 0.9,
      energyColor: "#cfd8dc",
      energySpeed: 1,
      energyChaos: 0.35,
      aurora: 0.25,
      glassOpacity: 0.55,
      quality: "Balanced",
      lightMode: false,
    },
    minimal: {
      id: "minimal",
      label: "Minimal",
      orbColors: ["#6caa92", "#6caa92", "#a8d5c4", "#f7f7f2", "#a8d5c4", "#6caa92", "#335e50"],
      orbPrimary: "#6caa92",
      orbSecondary: "#a8d5c4",
      strandCount: 1,
      speed: 0.55,
      intensity: 0.7,
      breath: 0.5,
      energyColor: "#6caa92",
      energySpeed: 0.5,
      energyChaos: 0.2,
      aurora: 0.1,
      glassOpacity: 0.8,
      quality: "Eco",
      lightMode: true,
      reduceMotion: true,
    },
  };

  function clampConfig(cfg) {
    cfg = Object.assign({}, cfg || {});
    cfg.strandCount = Math.max(1, Math.min(3, Math.round(cfg.strandCount || 3)));
    cfg.speed = Math.max(0, Math.min(2.5, Number(cfg.speed) || 1));
    cfg.intensity = Math.max(0, Math.min(2, Number(cfg.intensity) || 1));
    cfg.breath = Math.max(0, Math.min(2, Number(cfg.breath) || 1));
    cfg.energySpeed = Math.max(0, Math.min(2.5, Number(cfg.energySpeed) || 1));
    cfg.energyChaos = Math.max(0, Math.min(2, Number(cfg.energyChaos) || 0.5));
    cfg.aurora = Math.max(0, Math.min(1, Number(cfg.aurora) || 0.35));
    cfg.glassOpacity = Math.max(0.2, Math.min(0.95, Number(cfg.glassOpacity) || 0.7));
    var q = String(cfg.quality || "Balanced");
    if (["Ultra", "High", "Balanced", "Eco", "Static"].indexOf(q) < 0) q = "Balanced";
    cfg.quality = q;
    return cfg;
  }

  g.LumiPresets = {
    all: PRESETS,
    ids: Object.keys(PRESETS),
    get: function (id) {
      return clampConfig(PRESETS[id] || PRESETS.livingLight);
    },
    clamp: clampConfig,
  };
})(window);

/* android/app/src/main/assets/living/lumi-engine/lumi-orb.js */

/* Lumi Orb host — Strands WebGL2 (Ultra/High) with Canvas Eco/Static fallback. */
(function (g) {
  var C = g.LumiStrandsCore;
  if (!C) return;

  function qualityAllowsWebGL(q) {
    return q === "Ultra" || q === "High" || q === "Balanced";
  }

  function mountStrands(container, opts) {
    opts = opts || {};
    var props = Object.assign(
      {
        colors: C.DEFAULT_COLORS.slice(),
        count: 3,
        speed: 1,
        amplitude: 1,
        waviness: 1,
        energy: 0.65,
        thickness: 1,
        spread: 1,
        glow: 1,
        taper: 1,
        intensity: 1,
        saturation: 1,
        hueShift: 0,
        scale: 1,
        glass: true,
        glassSize: 1,
        refraction: 1,
        rim: 1,
        dispersion: 1,
        listening: false,
        level: undefined,
        interactive: false,
        clickPulse: false,
        intro: true,
        lightMode: true,
        opacity: 1,
        maxDevicePixelRatio: 2,
      },
      opts,
    );
    var propsRef = { current: props };
    var canvas = document.createElement("canvas");
    canvas.className = "lumi-orb-gl";
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none";
    canvas.setAttribute("aria-hidden", "true");
    var gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    container.style.position = container.style.position || "relative";
    container.appendChild(canvas);

    var program = null;
    var buffer = null;
    var loc = {};
    var names = [
      "uResolution",
      "uMotion",
      "uLevel",
      "uColors",
      "uCount",
      "uAmplitude",
      "uWaviness",
      "uThickness",
      "uGlow",
      "uTaper",
      "uSpread",
      "uHueShift",
      "uIntensity",
      "uSaturation",
      "uScale",
      "uGlass",
      "uRadius",
      "uRefraction",
      "uDispersion",
      "uRim",
      "uLean",
      "uIntro",
      "uPulse",
      "uLight",
      "uOpacity",
    ];
    function setup() {
      var next = C.createProgram(gl);
      if (!next) return false;
      program = next;
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.useProgram(next);
      loc = {};
      for (var ni = 0; ni < names.length; ni++) {
        loc[names[ni]] = gl.getUniformLocation(next, names[ni]);
      }
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      return true;
    }
    if (!setup()) {
      canvas.remove();
      return null;
    }

    var query = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    var st = {
      clock: 0,
      pace: 0,
      activity: 0,
      hover: 0,
      hoverTarget: 0,
      burst: 0,
      lean: [0, 0],
      leanTarget: [0, 0],
      pulse: 0,
      pulseV: 0,
      introStart: -1,
      intro: props.intro ? 0 : 1,
      visible: true,
      lost: false,
      raf: 0,
      last: 0,
      width: 0,
      height: 0,
      speechT: 0,
      paletteKey: "",
      palette: { flat: new Float32Array(C.MAX_COLORS * 3), count: 1 },
      disposed: false,
    };

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, Math.max(0.5, propsRef.current.maxDevicePixelRatio));
      var w = Math.max(1, Math.round((container.clientWidth || 160) * dpr));
      var h = Math.max(1, Math.round((container.clientHeight || 160) * dpr));
      if (w !== st.width || h !== st.height) {
        st.width = w;
        st.height = h;
        canvas.width = w;
        canvas.height = h;
      }
    }

    function updatePalette(list) {
      var key = list.join(",");
      if (key === st.paletteKey) return;
      st.paletteKey = key;
      var rgb = (list.length ? list : C.DEFAULT_COLORS).slice(0, C.MAX_COLORS).map(C.hexToRgb);
      var flat = new Float32Array(C.MAX_COLORS * 3);
      for (var i = 0; i < C.ROLES; i++) {
        var t = rgb.length > 1 ? (i / (C.ROLES - 1)) * (rgb.length - 1) : 0;
        var a = Math.floor(t);
        var b = Math.min(a + 1, rgb.length - 1);
        var f = t - a;
        flat.set(
          rgb[a].map(function (c, k) {
            return c + (rgb[b][k] - c) * f;
          }),
          i * 3,
        );
      }
      st.palette = { flat: flat, count: C.ROLES };
    }

    function draw() {
      if (st.lost || !program || st.disposed) return;
      var p = propsRef.current;
      updatePalette(Array.isArray(p.colors) ? p.colors : []);
      gl.viewport(0, 0, st.width, st.height);
      gl.uniform2f(loc.uResolution, st.width, st.height);
      var c = st.clock;
      var sway = 0.75 + 0.45 * st.pace;
      gl.uniform3f(
        loc.uMotion,
        (0.26 * Math.sin(0.53 * c) + 0.1 * Math.sin(1.19 * c + 1.3)) * sway,
        1 + (0.06 * Math.sin(0.71 * c) + 0.035 * Math.sin(1.37 * c + 0.4)) * sway,
        0.06 * Math.sin(0.41 * c + 2) * sway,
      );
      gl.uniform1f(loc.uLevel, C.clamp(st.activity, 0, 1));
      gl.uniform3fv(loc.uColors, st.palette.flat);
      gl.uniform1i(loc.uCount, C.clamp(Math.round(p.count), 1, 3));
      gl.uniform1f(loc.uAmplitude, p.amplitude);
      gl.uniform1f(loc.uWaviness, p.waviness);
      gl.uniform1f(loc.uThickness, p.thickness);
      gl.uniform1f(loc.uGlow, p.glow);
      gl.uniform1f(loc.uTaper, Math.max(0.05, p.taper));
      gl.uniform1f(loc.uSpread, p.spread);
      gl.uniform1f(loc.uHueShift, p.hueShift);
      gl.uniform1f(loc.uIntensity, p.intensity);
      gl.uniform1f(loc.uSaturation, p.saturation);
      gl.uniform1f(loc.uScale, Math.max(0.05, p.scale));
      gl.uniform1f(loc.uGlass, p.glass ? 1 : 0);
      gl.uniform1f(loc.uRadius, 0.42 * p.glassSize);
      gl.uniform1f(loc.uRefraction, p.refraction);
      gl.uniform1f(loc.uDispersion, p.dispersion);
      gl.uniform1f(loc.uRim, p.rim);
      gl.uniform2f(loc.uLean, st.lean[0], st.lean[1]);
      gl.uniform1f(loc.uIntro, st.intro);
      gl.uniform1f(loc.uPulse, st.pulse);
      gl.uniform1f(loc.uLight, p.lightMode ? 1 : 0);
      gl.uniform1f(loc.uOpacity, p.opacity);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function frame(now) {
      st.raf = 0;
      if (st.disposed) return;
      resize();
      var p = propsRef.current;
      var dt = st.last ? C.clamp((now - st.last) / 1000, 0, 0.05) : 0;
      st.last = now;
      var reduced = !!(query && query.matches) || !!p.reduceMotion;
      if (st.introStart < 0 && st.visible) st.introStart = now;
      if (p.intro && !reduced && st.introStart >= 0) {
        var t = C.clamp((now - st.introStart) / 1400, 0, 1);
        st.intro = 1 - Math.pow(1 - t, 3);
      } else st.intro = 1;
      st.hover += (st.hoverTarget - st.hover) * (1 - Math.exp(-dt / (st.hoverTarget > st.hover ? 0.25 : 0.6)));
      for (var i = 0; i < 2; i++) st.lean[i] += (st.leanTarget[i] - st.lean[i]) * (1 - Math.exp(-dt / 0.35));
      st.pulseV += (-170 * st.pulse - 14 * st.pulseV) * dt;
      st.pulse += st.pulseV * dt;
      st.burst *= Math.exp(-dt / 0.45);
      if (p.listening && !reduced) st.speechT += dt;
      var voice =
        typeof p.level === "number" ? C.clamp(p.level, 0, 1) : p.listening && !reduced ? C.speech(st.speechT) : 0;
      // Never invent mic: listening without level uses speech() only when explicitly preview-listening
      if (p.listening && typeof p.level !== "number" && !p.previewListening) voice = 0;
      var target = Math.min(1.2, Math.max(C.clamp(p.energy, 0, 1), voice) + st.hover * 0.18 + st.burst);
      st.activity += (target - st.activity) * (1 - Math.exp(-dt / (target > st.activity ? 0.18 : 0.5)));
      st.pace += (Math.min(1, st.activity) - st.pace) * (1 - Math.exp(-dt / 0.8));
      if (!reduced) st.clock += dt * p.speed * (0.6 + 1.6 * st.pace);
      draw();
      if (st.visible && !document.hidden && !st.lost && !reduced) st.raf = requestAnimationFrame(frame);
    }

    function wake() {
      if (!st.raf && st.visible && !st.lost && !st.disposed) {
        st.last = 0;
        st.raf = requestAnimationFrame(frame);
      }
    }

    function onLost() {
      st.lost = true;
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
    }
    function onRestored() {
      st.lost = false;
      if (setup()) wake();
    }
    canvas.addEventListener("webglcontextlost", function (ev) {
      ev.preventDefault();
      onLost();
    });
    canvas.addEventListener("webglcontextrestored", onRestored);
    function onVisibility() {
      if (document.hidden) {
        if (st.raf) cancelAnimationFrame(st.raf);
        st.raf = 0;
      } else wake();
    }
    document.addEventListener("visibilitychange", onVisibility);

    resize();
    wake();

    return {
      canvas: canvas,
      setProps: function (next) {
        propsRef.current = Object.assign({}, propsRef.current, next || {});
        wake();
      },
      dispose: function () {
        st.disposed = true;
        document.removeEventListener("visibilitychange", onVisibility);
        if (st.raf) cancelAnimationFrame(st.raf);
        try {
          var ext = gl.getExtension("WEBGL_lose_context");
          if (ext) ext.loseContext();
        } catch (e) {}
        canvas.remove();
      },
    };
  }

  g.LumiOrb = {
    qualityAllowsWebGL: qualityAllowsWebGL,
    mountStrands: mountStrands,
  };
})(window);

/* android/app/src/main/assets/living/lumi-engine/lumi-energy.js */

/* Lumi Energy — Electric Border WebGL2 along true rounded-rect contour. */
(function (g) {
  var C = g.LumiElectricCore;
  if (!C) return;

  function mountElectric(host, opts) {
    opts = opts || {};
    var settingsRef = {
      current: {
        color: opts.color || "#6caa92",
        glowColor: opts.glowColor || null,
        speed: opts.speed != null ? opts.speed : 1,
        chaos: opts.chaos != null ? opts.chaos : 0.5,
        spread: opts.spread != null ? opts.spread : 0.6,
        thickness: opts.thickness != null ? opts.thickness : 1.5,
        strands: opts.strands != null ? opts.strands : 3,
        glow: opts.glow != null ? opts.glow : 0.6,
        intensity: opts.intensity != null ? opts.intensity : 0.8,
        arcs: opts.arcs != null ? opts.arcs : 1,
        flicker: opts.flicker != null ? opts.flicker : 0.5,
        borderRadius: opts.borderRadius != null ? opts.borderRadius : 24,
        offset: opts.offset || 0,
        active: opts.active !== false,
        intro: opts.intro !== false,
        interactive: !!opts.interactive,
        cursorRadius: opts.cursorRadius || 90,
        light: opts.theme === "light",
        reduceMotion: !!opts.reduceMotion,
        decorative: !!opts.decorative,
      },
    };

    var wrap = document.createElement("div");
    wrap.className = "lumi-energy-wrap";
    wrap.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:2;overflow:visible";
    var canvas = document.createElement("canvas");
    canvas.className = "lumi-energy-gl";
    canvas.style.cssText = "position:absolute;left:0;top:0;pointer-events:none";
    wrap.appendChild(canvas);
    host.style.position = host.style.position || "relative";
    host.appendChild(wrap);

    var gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "default",
    });
    var program = gl ? C.link(gl) : null;
    if (!gl || !program) {
      wrap.remove();
      return null;
    }

    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var vao = gl.createVertexArray();
    var arcEnds = new Float32Array(C.ARCS * 4);
    var arcShape = new Float32Array(C.ARCS * 4);
    var pulseData = new Float32Array(C.PULSES * 4);
    var size = { width: 1, height: 1, ratio: 1 };
    var hover = { x: 0, y: 0, power: 0 };
    var sparks = [];
    var first = settingsRef.current;
    var power = first.active && !(first.intro && !reduced) ? 1 : 0;
    var reveal = power;
    var wasActive = first.active;
    var ink = first.light ? 1 : 0;
    var path = C.pathOf(1, 1, 0, 0);
    var time = Math.random() * 100;
    var raf = 0;
    var last = 0;
    var lost = false;
    var disposed = false;
    var resizePending = true;

    function applyResize() {
      var s = settingsRef.current;
      var width = Math.max(1, host.clientWidth || host.offsetWidth || 1);
      var height = Math.max(1, host.clientHeight || host.offsetHeight || 1);
      var canvasWidth = width + C.MARGIN * 2;
      var canvasHeight = height + C.MARGIN * 2;
      var ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(C.PIXEL_BUDGET / (canvasWidth * canvasHeight)));
      var pixelWidth = Math.max(1, Math.round(canvasWidth * ratio));
      var pixelHeight = Math.max(1, Math.round(canvasHeight * ratio));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      canvas.style.width = canvasWidth + "px";
      canvas.style.height = canvasHeight + "px";
      canvas.style.left = -C.MARGIN + "px";
      canvas.style.top = -C.MARGIN + "px";
      size.width = width;
      size.height = height;
      size.ratio = pixelWidth / canvasWidth;
      path = C.pathOf(width, height, s.borderRadius, s.offset);
    }

    function spawnArc(now) {
      var span = Math.min(path.perimeter * 0.3, 60 + Math.random() * 90);
      var start = Math.random() * path.perimeter;
      var from = start - span * (0.2 + Math.random() * 0.6);
      var to = from + span;
      var a = C.pointOn(path, from);
      var b = C.pointOn(path, to);
      var mid = C.pointOn(path, (from + to) / 2);
      var dx = b.x - a.x;
      var dy = b.y - a.y;
      var length = Math.hypot(dx, dy) || 1;
      var side = (-dy / length) * mid.nx + (dx / length) * mid.ny;
      var bow = Math.min(C.MARGIN - 30, length * (0.14 + Math.random() * 0.16) + 5);
      return {
        ax: a.x,
        ay: a.y,
        bx: b.x,
        by: b.y,
        bow: side >= 0 ? bow : -bow,
        seed: 1 + Math.random() * 60,
        born: now,
        life: 0.35 + Math.random() * 0.45,
      };
    }

    function render(s, heatPower) {
      var u = program.uniforms;
      var width = size.width + C.MARGIN * 2;
      var height = size.height + C.MARGIN * 2;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (power <= 0.001 && !sparks.length) return;
      gl.useProgram(program.program);
      gl.uniform2f(u.uSize, width, height);
      gl.uniform1f(u.uRatio, size.ratio);
      gl.uniform2f(u.uCenter, width / 2, height / 2);
      gl.uniform2f(u.uHalf, path.hx, path.hy);
      gl.uniform1f(u.uRadius, path.r);
      gl.uniform3f(u.uParam, path.ax, path.ay, path.vr);
      gl.uniform1f(u.uPerimeter, path.perimeter);
      gl.uniform4f(
        u.uCells,
        Math.max(1, Math.round(path.perimeter / 75)),
        Math.max(2, Math.round(path.perimeter / 25)),
        Math.max(3, Math.round(path.perimeter / 9)),
        Math.max(4, Math.round(path.perimeter / 4)),
      );
      gl.uniform2f(u.uSoft, Math.max(1, Math.round(path.perimeter / 150)), Math.max(1, Math.round(path.perimeter / 50)));
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uPower, power * power * (3 - 2 * power));
      gl.uniform1f(u.uReveal, reveal);
      gl.uniform3f(u.uHover, hover.x + C.MARGIN, hover.y + C.MARGIN, heatPower);
      gl.uniform1f(u.uHoverRadius, s.cursorRadius);
      gl.uniform4fv(u.uPulses, pulseData);
      var base = C.parseColor(s.color);
      var core = base.map(function (ch) {
        return ch + (1 - ch) * 0.55;
      });
      var glow = s.glowColor ? C.parseColor(s.glowColor) : base;
      gl.uniform3fv(u.uCore, core);
      gl.uniform3fv(u.uGlowColor, glow);
      gl.uniform1f(u.uIntensity, s.intensity);
      gl.uniform1f(u.uGlow, s.glow);
      gl.uniform1f(u.uThickness, s.thickness);
      gl.uniform1f(u.uStrands, s.strands);
      gl.uniform1f(u.uChaos, s.chaos);
      gl.uniform1f(u.uSpread, s.spread);
      gl.uniform1f(u.uFlicker, reduced || s.reduceMotion ? 0 : s.flicker);
      gl.uniform1f(u.uInk, ink);
      gl.uniform4fv(u.uArcEnds, arcEnds);
      gl.uniform4fv(u.uArcShape, arcShape);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function frame(now) {
      raf = 0;
      if (disposed || lost) return;
      if (resizePending) {
        resizePending = false;
        applyResize();
      }
      var s = settingsRef.current;
      var dt = C.clamp((now - last) / 1000 || 0, 0, 0.05);
      last = Math.max(last, now);
      var motion = reduced || s.reduceMotion ? 0.2 : 1;
      time += dt * Math.max(0, s.speed) * motion;
      if (s.active && !wasActive) reveal = 0;
      wasActive = s.active;
      power += ((s.active ? 1 : 0) - power) * (1 - Math.exp(-dt / (s.active ? 0.28 : 0.4)));
      if (s.active) reveal = reduced || s.reduceMotion ? 1 : Math.min(1, reveal + dt / 0.9);
      ink += ((s.light ? 1 : 0) - ink) * (1 - Math.exp(-dt / 0.35));

      // arcs
      if (s.active && s.arcs > 0 && !(reduced || s.reduceMotion) && Math.random() < dt * s.arcs * 1.2 && sparks.length < C.ARCS) {
        sparks.push(spawnArc(now / 1000));
      }
      sparks = sparks.filter(function (sp) {
        return now / 1000 - sp.born < sp.life;
      });
      arcEnds.fill(0);
      arcShape.fill(0);
      for (var i = 0; i < sparks.length && i < C.ARCS; i++) {
        var sp = sparks[i];
        var age = (now / 1000 - sp.born) / sp.life;
        var amp = Math.sin(Math.PI * Math.min(1, Math.max(0, age)));
        arcEnds[i * 4] = sp.ax + C.MARGIN;
        arcEnds[i * 4 + 1] = sp.ay + C.MARGIN;
        arcEnds[i * 4 + 2] = sp.bx + C.MARGIN;
        arcEnds[i * 4 + 3] = sp.by + C.MARGIN;
        arcShape[i * 4] = sp.bow;
        arcShape[i * 4 + 1] = amp;
        arcShape[i * 4 + 2] = sp.seed;
        arcShape[i * 4 + 3] = 1;
      }

      hover.power *= Math.exp(-dt / 0.35);
      render(s, hover.power);
      if (!document.hidden && (s.active || power > 0.01 || sparks.length)) raf = requestAnimationFrame(frame);
    }

    function wake() {
      if (!raf && !disposed && !lost) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    }

    canvas.addEventListener("webglcontextlost", function (ev) {
      ev.preventDefault();
      lost = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    });
    canvas.addEventListener("webglcontextrestored", function () {
      lost = false;
      program = C.link(gl);
      if (program) wake();
    });
    function onVisibility() {
      if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; }
      else wake();
    }
    document.addEventListener("visibilitychange", onVisibility);
    var observer = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(function () {
        resizePending = true;
        wake();
      });
      observer.observe(host);
    }

    wake();
    return {
      setProps: function (next) {
        Object.assign(settingsRef.current, next || {});
        if (next && next.theme) settingsRef.current.light = next.theme === "light";
        resizePending = true;
        wake();
      },
      dispose: function () {
        disposed = true;
        document.removeEventListener("visibilitychange", onVisibility);
        if (observer) observer.disconnect();
        if (raf) cancelAnimationFrame(raf);
        try {
          var ext = gl.getExtension("WEBGL_lose_context");
          if (ext) ext.loseContext();
        } catch (e) {}
        wrap.remove();
      },
    };
  }

  g.LumiEnergy = { mountElectric: mountElectric };
})(window);

/* android/app/src/main/assets/living/lumi-engine/lumi-engine.js */

/* Lumi Visual Engine 1.0 — scheduler, quality, mounts, persistence. */
(function (g) {
  var STORE_KEY = "lumivance.lumiVisual.v1";
  var instances = { orbs: [], energies: [] };
  var config = null;
  var caps = { webgl2: false, maxDpr: 2 };
  var fps = { frames: 0, last: 0, value: 0 };
  var unsubState = null;
  var bootstrapped = false;
  var mountedQuality = null, mountRaf = 0, fpsRaf = 0;
  var ecoLocked = false; // one-way FPS degrade latch (never upgrades back)
  var lowFpsWindows = 0;
  var bootAt = 0;

  function isLowEnd() {
    var cores = navigator.hardwareConcurrency || 8;
    var mem = navigator.deviceMemory || 8; // GB, coarse buckets; absent = assume ok
    return cores <= 4 || mem <= 3;
  }

  function detect() {
    try {
      var c = document.createElement("canvas");
      var gl = c.getContext("webgl2");
      caps.webgl2 = !!gl;
      if (gl) {
        var lose = gl.getExtension("WEBGL_lose_context");
        if (lose) lose.loseContext();
      }
    } catch (e) {
      caps.webgl2 = false;
    }
    caps.maxDpr = Math.min(2, window.devicePixelRatio || 1);
    return caps;
  }

  function loadConfig() {
    var base = g.LumiPresets ? g.LumiPresets.get("livingLight") : {};
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) base = Object.assign(base, JSON.parse(raw));
    } catch (e) {}
    return g.LumiPresets ? g.LumiPresets.clamp(base) : base;
  }

  function saveConfig() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(config));
    } catch (e) {}
  }

  function pickQuality(requested) {
    var q = requested || (config && config.quality) || "Balanced";
    var modest = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) ||
      (navigator.deviceMemory && navigator.deviceMemory <= 2);
    if (modest && q !== 'Static') q = 'Eco';
    if (!caps.webgl2 && (q === "Ultra" || q === "High" || q === "Balanced")) q = "Eco";
    if (config && config.reduceMotion) {
      if (q === "Ultra" || q === "High") q = "Balanced";
    }
    return q;
  }

  function orbPropsFromConfig(cfg, derived) {
    var energy = 0.35 * (cfg.breath || 1);
    var level = undefined;
    var listening = false;
    var previewListening = false;
    if (derived && derived.voice) {
      if (typeof derived.voice.audioLevel === "number") level = derived.voice.audioLevel;
      if (derived.voice.state === "LISTENING") listening = true;
      if (derived.voice.state === "SPEAKING") energy = Math.max(energy, 0.85);
      if (derived.voice.state === "THINKING") energy = Math.max(energy, 0.5);
      if (derived.voice.preview && listening && level == null) previewListening = true;
    }
    if (derived && derived.task) {
      if (derived.task.state === "EXECUTING" || derived.task.state === "THINKING") energy = Math.max(energy, 0.7);
      if (derived.task.state === "AWAITING_APPROVAL") energy = Math.max(energy, 0.55);
      if (derived.task.state === "SUCCESS") energy = Math.max(energy, 0.45);
      if (derived.task.state === "ERROR") energy = Math.max(energy, 0.4);
    }
    var phone = document.getElementById("phone");
    var theme = (phone && phone.dataset && phone.dataset.theme) || "light";
    var lightMode = cfg.lightMode;
    if (lightMode == null) lightMode = theme !== "dark";
    if (theme === "contrast") lightMode = true;
    return {
      colors: cfg.orbColors || undefined,
      count: cfg.strandCount || 3,
      speed: cfg.speed || 1,
      intensity: cfg.intensity || 1,
      amplitude: cfg.breath || 1,
      energy: energy,
      level: level,
      listening: listening,
      previewListening: previewListening,
      lightMode: !!lightMode,
      reduceMotion: !!cfg.reduceMotion || theme === "contrast",
      maxDevicePixelRatio: isLowEnd() ? 1 : cfg.quality === "Ultra" ? 2 : cfg.quality === "High" ? 2 : 1.5,
      glass: true,
      refraction: cfg.quality === "Eco" || isLowEnd() ? 0.6 : 1,
      dispersion: cfg.quality === "Ultra" || cfg.quality === "High" ? 1 : 0.4,
    };
  }

  function energyPropsFromConfig(cfg, derived, host) {
    var business = derived && derived.borderBusiness;
    var decorative = !business && !!(cfg.decorativeEnergy || host.getAttribute("data-lumi-energy") === "decor");
    var active = false;
    var color = cfg.energyColor || "#6caa92";
    if (business && derived.task) {
      active = true;
      if (derived.task.state === "AWAITING_APPROVAL") color = "#d6b881";
      else if (derived.task.state === "SUCCESS") color = "#7dcea0";
      else if (derived.task.state === "ERROR") color = "#cf8e8b";
    } else if (decorative) {
      active = true;
    } else if (host.classList.contains("energy") && host.getAttribute("data-lumi-energy") !== "off") {
      // Preview pages may show energy class — treat as decorative only if marked simulation
      active = host.getAttribute("data-lumi-sim") === "1";
      decorative = active;
    }
    var radius = parseFloat(getComputedStyle(host).borderRadius) || 22;
    return {
      color: color,
      speed: cfg.energySpeed || 1,
      chaos: cfg.energyChaos || 0.5,
      intensity: (cfg.intensity || 1) * 0.85,
      strands: Math.max(1, Math.min(6, (cfg.strandCount || 3) + 1)),
      borderRadius: radius,
      active: active && !cfg.reduceMotion,
      decorative: decorative,
      theme: cfg.lightMode === false ? "dark" : "light",
      reduceMotion: !!cfg.reduceMotion,
    };
  }

  function clearMounts() {
    instances.orbs.forEach(function (x) {
      if (x.canvas && x.canvas.dataset) delete x.canvas.dataset.lumiGl;
      try {
        x.handle && x.handle.dispose();
      } catch (e) {}
    });
    instances.energies.forEach(function (x) {
      try {
        x.handle && x.handle.dispose();
      } catch (e) {}
    });
    instances.orbs = [];
    instances.energies = [];
  }

  function wrapOrbCanvas(canvas) {
    var parent = canvas.parentElement;
    if (!parent) return null;
    parent.querySelectorAll(".lumi-orb-gl,.lumi-orb-host").forEach(function (n) {
      n.remove();
    });
    var host = document.createElement("div");
    host.className = "lumi-orb-host";
    host.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    // hide legacy 2d canvas when webgl used
    canvas.style.opacity = "0";
    canvas.style.position = "absolute";
    parent.style.position = parent.style.position || "relative";
    parent.appendChild(host);
    return host;
  }

  function mountAll() {
    if (document.hidden) return;
    var q = pickQuality();
    // Idempotent: a re-render that kept the same orb canvas (or a redundant
    // startCanvas) must NOT dispose + loseContext + recreate the WebGL orb.
    // That churn was the visible flicker on low-end devices.
    var liveOrbs = instances.orbs.filter(function (x) { return x.canvas && x.canvas.isConnected; });
    if (mountedQuality === q && liveOrbs.length && liveOrbs.length === instances.orbs.length &&
        document.querySelectorAll(".orbcanvas").length === liveOrbs.length) {
      syncFromState();
      applyAuroraGlass();
      return;
    }
    if (q !== mountedQuality) { clearMounts(); mountedQuality = q; }
    instances.orbs = instances.orbs.filter(function (x) {
      if (x.canvas.isConnected) return true;
      x.handle && x.handle.dispose(); return false;
    });
    instances.energies = instances.energies.filter(function (x) {
      if (x.el.isConnected) return true;
      x.handle && x.handle.dispose(); return false;
    });
    var derived = g.LumiState ? g.LumiState.derived() : {};
    var useGL = caps.webgl2 && g.LumiOrb && g.LumiOrb.qualityAllowsWebGL(q) && q !== "Eco" && q !== "Static";

    document.querySelectorAll(".orbcanvas").forEach(function (canvas) {
      var existing = instances.orbs.find(function (x) { return x.canvas === canvas; });
      if (existing) { existing.handle.setProps(orbPropsFromConfig(config, derived)); return; }
      if (q === "Static") {
        canvas.style.opacity = "1";
        return;
      }
      if (useGL && g.LumiStrandsCore) {
        var host = wrapOrbCanvas(canvas);
        if (!host) return;
        canvas.dataset.lumiGl = "1"; // boot 2D fallback skips GL canvases
        var handle = g.LumiOrb.mountStrands(host, orbPropsFromConfig(config, derived));
        if (handle) {
          instances.orbs.push({ canvas: canvas, handle: handle });
        } else {
          canvas.style.opacity = "1";
          delete canvas.dataset.lumiGl;
          host.remove();
        }
      } else {
        canvas.style.opacity = "1";
      }
    });

    document.querySelectorAll(".energy, [data-lumi-energy]").forEach(function (el) {
      var existing = instances.energies.find(function (x) { return x.el === el; });
      if (existing) { existing.handle.setProps(energyPropsFromConfig(config, derived, el)); return; }
      if (q === "Static" || q === "Eco") return;
      if (!caps.webgl2 || !g.LumiEnergy) return;
      el.querySelectorAll(".lumi-energy-wrap").forEach(function (n) {
        n.remove();
      });
      var handle = g.LumiEnergy.mountElectric(el, energyPropsFromConfig(config, derived, el));
      if (handle) instances.energies.push({ el: el, handle: handle });
    });

    applyAuroraGlass();
  }

  function applyAuroraGlass() {
    var root = document.getElementById("phone") || document.body;
    root.style.setProperty("--lumi-aurora", String(config.aurora || 0));
    root.style.setProperty("--lumi-glass", String(config.glassOpacity || 0.7));
    root.classList.toggle("lumi-aurora-on", (config.aurora || 0) > 0.08 && !config.reduceMotion);
    root.classList.toggle("lumi-glass-on", true);
    root.dataset.lumiQuality = pickQuality();
  }

  function tickFps(now) {
    fps.frames++;
    if (!fps.last) fps.last = now;
    if (now - fps.last >= 1000) {
      fps.value = fps.frames;
      fps.frames = 0;
      fps.last = now;
      // One-way degrade with hysteresis: 3 consecutive sub-24fps windows
      // after a 4s warmup latch Eco for the session; never switch back
      // (quality flip-flop itself reads as flicker).
      if (!ecoLocked && bootAt && now - bootAt > 4000 && config && pickQuality() !== "Eco" && pickQuality() !== "Static") {
        if (fps.value < 24) {
          if (++lowFpsWindows >= 3) {
            ecoLocked = true;
            config.quality = "Eco"; // session only, not persisted
            mountAll();
          }
        } else lowFpsWindows = 0;
      }
    }
  }

  function scheduleMount() {
    if (mountRaf || document.hidden) return;
    mountRaf = requestAnimationFrame(function () { mountRaf = 0; mountAll(); });
  }

  function syncFromState(lane) {
    var derived = g.LumiState ? g.LumiState.derived() : {};
    var op = orbPropsFromConfig(config, derived);
    instances.orbs.forEach(function (x) {
      x.handle && x.handle.setProps(op);
    });
    if (lane === "voice") return; // level ticks: no border re-style/layout
    instances.energies.forEach(function (x) {
      x.handle && x.handle.setProps(energyPropsFromConfig(config, derived, x.el));
    });
  }

  function bootstrap() {
    if (bootstrapped) return;
    bootstrapped = true;
    bootAt = performance.now();
    detect();
    config = loadConfig();
    if (!caps.webgl2 && (config.quality === "Ultra" || config.quality === "High")) {
      config.quality = "Eco";
    }
    if (g.LumiState) {
      unsubState = g.LumiState.subscribe(function (snap) {
        syncFromState(snap && snap.lane);
      });
    }
    // Hook after living startCanvas
    var prevStart = g.startCanvas;
    g.startCanvas = function () {
      if (typeof prevStart === "function") prevStart();
      // remount after DOM render
      scheduleMount();
    };
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        cancelAnimationFrame(fpsRaf); fpsRaf = 0;
        cancelAnimationFrame(mountRaf); mountRaf = 0;
      } else {
        fps.last = 0; fps.frames = 0;
        syncFromState(); scheduleMount();
        if (!fpsRaf) fpsRaf = requestAnimationFrame(loop);
      }
    });
    // FPS sampler
    function loop(t) {
      fpsRaf = 0;
      if (document.hidden) return;
      tickFps(t);
      fpsRaf = requestAnimationFrame(loop);
    }
    fpsRaf = requestAnimationFrame(loop);
    scheduleMount();
  }

  g.LumiEngine = {
    caps: function () {
      return Object.assign({}, caps, { fps: fps.value, frameMetric: 'RAF callback rate, not rendered FPS', mountedOrbs: instances.orbs.length, mountedEnergies: instances.energies.length });
    },
    getConfig: function () {
      return Object.assign({}, config);
    },
    setConfig: function (partial, persist) {
      if (partial && partial.quality) { ecoLocked = false; lowFpsWindows = 0; }
      config = g.LumiPresets.clamp(Object.assign({}, config, partial || {}));
      if (persist !== false) saveConfig();
      mountAll();
      return config;
    },
    applyPreset: function (id) {
      return this.setConfig(g.LumiPresets.get(id), true);
    },
    resetDefaults: function () {
      try {
        localStorage.removeItem(STORE_KEY);
      } catch (e) {}
      config = g.LumiPresets.get("livingLight");
      mountAll();
      return config;
    },
    remount: mountAll,
    bootstrap: bootstrap,
    /** Preview-only state helpers for Visual Lab */
    simVoice: function (state, audioLevel) {
      if (!g.LumiState) return;
      g.LumiState.publishVoice({
        state: state,
        source: "visual-lab",
        audioLevel: audioLevel,
        preview: true,
        mode: "SIMULATION",
      });
    },
    simTask: function (state) {
      if (!g.LumiState) return;
      g.LumiState.publishTask({
        state: state,
        source: "visual-lab",
        taskId: "sim-task",
        preview: true,
        mode: "SIMULATION",
      });
    },
  };
})(window);
