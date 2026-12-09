# -*- coding: utf-8 -*-
"""Build Lumi Visual Engine modules from user-supplied React Bits sources."""
from pathlib import Path
import re

ROOT = Path(r"D:\Lumivance")
OUT = ROOT / "android/app/src/main/assets/living/lumi-engine"
OUT.mkdir(parents=True, exist_ok=True)


def extract_jsx(ref: Path) -> str:
    text = ref.read_text(encoding="utf-8")
    m = re.search(r"### Full Component Source\s*```jsx\n(.*?)```", text, re.S)
    if not m:
        raise SystemExit(f"no jsx in {ref}")
    return m.group(1)


def extract_css(ref: Path) -> str:
    text = ref.read_text(encoding="utf-8")
    blocks = re.findall(r"```css\n(.*?)```", text, re.S)
    return blocks[0] if blocks else ""


strands_ref = ROOT / "docs/ui3/design-pack/Lumivance-UI-3.0/references/Strands-user-supplied.txt"
eb_ref = ROOT / "docs/ui3/design-pack/Lumivance-UI-3.0/references/ElectricBorder-user-supplied.txt"
strands_jsx = extract_jsx(strands_ref)
eb_jsx = extract_jsx(eb_ref)

# --- Strands shaders head ---
s = strands_jsx
s = s.replace("'use client';", "")
s = re.sub(r"import\s+.*?from\s+['\"].*?['\"];?\n", "", s)
start = s.find("const MAX_COLORS")
end = s.find("export default function Strands")
head = s[start:end]

# --- Electric shaders head ---
e = eb_jsx
e = e.replace("'use client';", "")
e = re.sub(r"import\s+.*?from\s+['\"].*?['\"];?\n", "", e)
estart = e.find("const ARCS")
eend = e.find("const ElectricBorder =")
eb_head = e[estart:eend]
# substitute template literals used inside FRAGMENT/VERTEX strings
replacements = {
    "${PULSES}": "3",
    "${ARCS}": "4",
    "${SURGE_SPEED}": "560",
    "${SURGE_SPEED}.0": "560.0",
    "${MARGIN}": "64",
    "${PIXEL_BUDGET}": "3e6",
}
for k, v in replacements.items():
    eb_head = eb_head.replace(k, v)
left = re.findall(r"\$\{[^}]+\}", eb_head)
print("electric leftovers", left)

(OUT / "strands-core.js").write_text(
    "/* Strands WebGL2 core — adapted from user-supplied React Bits Strands (local pack). */\n"
    "(function (g) {\n"
    + head
    + "\n  g.LumiStrandsCore = { MAX_COLORS, ROLES, VERT, FRAG, hexToRgb, clamp, compile, createProgram, smooth, speech, DEFAULT_COLORS };\n"
    + "})(window);\n",
    encoding="utf-8",
)

(OUT / "electric-core.js").write_text(
    "/* Electric Border WebGL2 core — adapted from user-supplied React Bits ElectricBorder (local pack). */\n"
    "(function (g) {\n"
    + eb_head
    + "\n  g.LumiElectricCore = { ARCS, PULSES, MARGIN, PIXEL_BUDGET, SURGE_SPEED, HALF_PI, VERTEX, FRAGMENT, clamp, parseColor, compile, link, roundBox, pathOf, pointOn, nearestOn };\n"
    + "})(window);\n",
    encoding="utf-8",
)

css_s = extract_css(strands_ref)
css_e = extract_css(eb_ref)
if css_s:
    (OUT / "strands.css").write_text(css_s, encoding="utf-8")
if css_e:
    (OUT / "electric-border.css").write_text(css_e, encoding="utf-8")

print("wrote cores", (OUT / "strands-core.js").stat().st_size, (OUT / "electric-core.js").stat().st_size)
