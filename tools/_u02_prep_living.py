# -*- coding: utf-8 -*-
"""Prepare living shell HTML from Preview with Android embed CSS (U02)."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
src = root / "docs/ui3/Lumivance-Preview.html"
dst = root / "android/app/src/main/assets/living/index.html"
dst.parent.mkdir(parents=True, exist_ok=True)
c = src.read_text(encoding="utf-8")

# Prefer visualparity embed CSS if present (already proven on device).
vp = root / "android/app/src/main/assets/visualparity/index.html"
if vp.exists():
    v = vp.read_text(encoding="utf-8")
    # Extract style blocks that hide desk / force phone fill
    marker = "/* ANDROID_EMBED_BEGIN */"
    if marker in v:
        start = v.index(marker)
        end = v.index("/* ANDROID_EMBED_END */", start) + len("/* ANDROID_EMBED_END */")
        embed = v[start:end]
        if "ANDROID_EMBED_BEGIN" not in c:
            c = c.replace("</style>", "\n" + embed + "\n</style>", 1)
    elif ".desk{display:block!important" in v or "android-embed" in v:
        # pull a known fragment from identity android CSS pattern
        pass

ANDROID_EMBED = """
/* ANDROID_EMBED_BEGIN */
html,body{height:100%;overflow:hidden;background:#102A30}
.desk{display:block!important;min-height:100%!important;height:100%!important;padding:0!important;gap:0!important;grid-template-columns:none!important;align-items:stretch!important}
.side,.right,.demo-pill,.routes,.rail,.inspector,#railnav,#insTitle,#insDesc,#insChips,.toolbar{display:none!important}
.phone{width:100%!important;max-width:100%!important;height:100%!important;min-height:100%!important;border-radius:0!important;border:0!important;box-shadow:none!important;margin:0!important}
.screen{padding-top:max(12px, env(safe-area-inset-top));padding-bottom:8px}
.nav{margin-bottom:max(9px, env(safe-area-inset-bottom))!important}
body.u02-reduce *{animation:none!important;transition:none!important}
body.u02-large{font-size:112%}
/* ANDROID_EMBED_END */
"""

if "ANDROID_EMBED_BEGIN" not in c:
    if "</style>" in c:
        c = c.replace("</style>", ANDROID_EMBED + "\n</style>", 1)
    else:
        c = ANDROID_EMBED + c

# Boot marker for shell
if "data-u02-shell" not in c:
    c = c.replace("<body", '<body data-u02-shell="1"', 1)

dst.write_text(c, encoding="utf-8", newline="\n")
print("wrote", dst, "bytes", dst.stat().st_size)
