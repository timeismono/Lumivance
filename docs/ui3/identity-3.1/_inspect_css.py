from pathlib import Path
import re
css = Path(r"D:\Lumivance\docs\ui3\identity-3.1\_extract_style.css").read_text(encoding="utf-8")
for sel in [".phone", ".viewport", ".view", ".aurora", ".desk", ".orb", "body"]:
    for m in re.finditer(re.escape(sel) + r"[^{]*\{[^}]*\}", css):
        print(m.group(0)[:300])
        print("---")
