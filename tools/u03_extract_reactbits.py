# -*- coding: utf-8 -*-
from pathlib import Path
import re

ROOT = Path(r"D:\Lumivance")
OUT = ROOT / "android" / "app" / "src" / "main" / "assets" / "living" / "lumi-engine"
OUT.mkdir(parents=True, exist_ok=True)


def extract_jsx(ref_path: Path) -> str:
    text = ref_path.read_text(encoding="utf-8")
    m = re.search(r"### Full Component Source\s*```jsx\n(.*?)```", text, re.S)
    if not m:
        raise SystemExit(f"no jsx in {ref_path}")
    return m.group(1)


def extract_css(ref_path: Path) -> str:
    text = ref_path.read_text(encoding="utf-8")
    blocks = re.findall(r"```css\n(.*?)```", text, re.S)
    return blocks[0] if blocks else ""


def strands_to_vanilla(jsx: str) -> str:
    """Convert React Strands component to vanilla LumiOrbStrands class."""
    # Keep shaders and helpers; replace React export with class API.
    # Strip 'use client', imports, export default function ... body replaced.
    jsx = jsx.replace("'use client';", "")
    jsx = re.sub(r"import\s+.*?from\s+['\"].*?['\"];?\n", "", jsx)
    # Extract from const MAX_COLORS through speech/DEFAULT_COLORS/helpers before export
    start = jsx.find("const MAX_COLORS")
    export_at = jsx.find("export default function Strands")
    if start < 0 or export_at < 0:
        raise SystemExit("unexpected Strands structure")
    head = jsx[start:export_at]
    # Extract props defaults from function signature roughly via DEFAULT usage
    body = jsx[export_at:]
    # Remove React hooks section — we'll rewrite mount API using same GL loop logic
    # Find the useEffect that does the GL setup — keep inner logic by regex is hard;
    # Instead keep head (shaders+helpers) and append a hand-written vanilla host that
    # mirrors the React effect uniforms/render loop from the source.
    return head


strands_ref = ROOT / "docs/ui3/design-pack/Lumivance-UI-3.0/references/Strands-user-supplied.txt"
eb_ref = ROOT / "docs/ui3/design-pack/Lumivance-UI-3.0/references/ElectricBorder-user-supplied.txt"

strands_jsx = extract_jsx(strands_ref)
eb_jsx = extract_jsx(eb_ref)
(OUT / "_raw_strands.jsx").write_text(strands_jsx, encoding="utf-8")
(OUT / "_raw_electric.jsx").write_text(eb_jsx, encoding="utf-8")
css_s = extract_css(strands_ref)
css_e = extract_css(eb_ref)
if css_s:
    (OUT / "strands.css").write_text(css_s, encoding="utf-8")
if css_e:
    (OUT / "electric-border.css").write_text(css_e, encoding="utf-8")

head = strands_to_vanilla(strands_jsx)
(OUT / "strands-shaders.js").write_text(
    "/* Extracted Strands shaders+helpers from user-supplied React Bits source — local pack only */\n"
    + "(function (global) {\n"
    + head
    + "\nglobal.__LUMI_STRANDS = { MAX_COLORS, ROLES, VERT, FRAG, hexToRgb, clamp, compile, createProgram, smooth, speech, DEFAULT_COLORS };\n"
    + "})(typeof window !== 'undefined' ? window : globalThis);\n",
    encoding="utf-8",
)
print("strands-shaders.js", (OUT / "strands-shaders.js").stat().st_size)

# Electric: extract from const ARCS through link/helpers before export
eb = eb_jsx.replace("'use client';", "")
eb = re.sub(r"import\s+.*?from\s+['\"].*?['\"];?\n", "", eb)
s = eb.find("const ARCS")
e = eb.find("export default function ElectricBorder")
if s < 0 or e < 0:
    raise SystemExit("unexpected ElectricBorder structure")
eb_head = eb[s:e]
# Expand template literals with ARCS/PULSES constants for WebGL source strings
# The FRAGMENT uses ${PULSES} etc — evaluate in a sandbox after defining constants
ns = {}
exec(
    eb_head.split("const VERTEX")[0]
    + "VERTEX=None; FRAGMENT=None\n",
    ns,
    ns,
)
# Better: use Python to substitute ${ARCS} ${PULSES} ${SURGE_SPEED} ${MARGIN} etc in the raw js text
for name, val in [("ARCS", 4), ("PULSES", 3), ("MARGIN", 64), ("PIXEL_BUDGET", "3e6"), ("SURGE_SPEED", 560)]:
    eb_head = eb_head.replace("${" + name + "}", str(val))
    eb_head = eb_head.replace("${" + name + ".0}", str(float(val) if name == "SURGE_SPEED" else val) + (".0" if name == "SURGE_SPEED" else ""))
# Fix remaining ${PULSES} in array sizes already handled; check leftovers
left = re.findall(r"\$\{[^}]+\}", eb_head)
print("electric leftover templates", left[:20], "count", len(left))

(OUT / "electric-shaders.js").write_text(
    "/* Extracted Electric Border shaders+helpers from user-supplied React Bits source — local pack only */\n"
    + "(function (global) {\n"
    + eb_head
    + "\nglobal.__LUMI_ELECTRIC = { ARCS, PULSES, MARGIN, PIXEL_BUDGET, SURGE_SPEED, HALF_PI, VERTEX, FRAGMENT, clamp, parseColor, compile, link, roundBox, pathOf, pointOn };\n"
    + "})(typeof window !== 'undefined' ? window : globalThis);\n",
    encoding="utf-8",
)
print("electric-shaders.js", (OUT / "electric-shaders.js").stat().st_size)
print("done", OUT)
