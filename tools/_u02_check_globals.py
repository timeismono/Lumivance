from pathlib import Path
c = Path(r"D:/Lumivance/android/app/src/main/assets/living/index.html").read_text(encoding="utf-8")
for p in [
    "renderers",
    "function render",
    "const state",
    "let state",
    'id="screen"',
    'class="screen"',
    "function goTo",
    "window.goTo",
    "drawOrbs",
]:
    print(p, c.find(p))
# snippet around renderers
i = c.find("renderers")
print(c[i : i + 200] if i >= 0 else "no")
i = c.find("function render(")
print("render fn", c[i : i + 120] if i >= 0 else "no")
