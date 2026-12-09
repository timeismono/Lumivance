from pathlib import Path
import re

src = Path(r"D:\Lumivance\docs\ui3\identity-3.1\Identity-Preview.html").read_text(encoding="utf-8")
style = re.search(r"<style>(.*?)</style>", src, re.S).group(1)
script = re.search(r"<script>(.*?)</script>", src, re.S).group(1)
base = Path(r"D:\Lumivance\docs\ui3\identity-3.1")
(base / "_extract_style.css").write_text(style, encoding="utf-8")
(base / "_extract_script.js").write_text(script, encoding="utf-8")
print("style", len(style), "script", len(script))
