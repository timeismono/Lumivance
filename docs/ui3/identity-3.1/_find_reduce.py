from pathlib import Path
t = Path(r"D:\Lumivance\android\app\src\main\assets\identity\index.html").read_text(encoding="utf-8")
i = t.find("$('#reduce')")
print("idx", i)
print(repr(t[i:i+280]))
j = t.rfind("render()")
print("last render", j, repr(t[j:j+40]))
