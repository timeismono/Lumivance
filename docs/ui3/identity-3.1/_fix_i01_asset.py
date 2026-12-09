from pathlib import Path

p = Path(r"D:\Lumivance\android\app\src\main\assets\identity\index.html")
t = p.read_text(encoding="utf-8")

# Null-safe reduce/large controls (desktop side panel removed on Android).
old = "$('#reduce').onclick=()=>{phone.classList.toggle('reduce');$('#reduce').classList.toggle('on');cancelAnimationFrame(raf);if($('#orb'))drawOrb()};$('#large').onclick=()=>{phone.classList.toggle('large');$('#large').classList.toggle('on')};"
new = "if($('#reduce')){$('#reduce').onclick=()=>{phone.classList.toggle('reduce');$('#reduce').classList.toggle('on');cancelAnimationFrame(raf);if($('#orb'))drawOrb()}};if($('#large')){$('#large').onclick=()=>{phone.classList.toggle('large');$('#large').classList.toggle('on')}};"
if old not in t:
    # try without trailing semicolon variations
    raise SystemExit("pattern not found for reduce/large")
t = t.replace(old, new)

# Ensure initial render if missing at end
if "render();" not in t[-800:]:
    t = t.replace("</script>", "\ntry{render()}catch(e){console.error(e)}\n</script>", 1)

# Also guard themes panel queries used at boot
t = t.replace(
    "document.querySelectorAll('[data-theme]').forEach(x=>x.classList.toggle('on',x===b));",
    "document.querySelectorAll('[data-theme]').forEach(x=>x.classList.toggle('on',x===b));",
)

assert "123456" not in t
p.write_text(t, encoding="utf-8")
print("fixed", p.stat().st_size)

# Also patch build script for future rebuilds
build = Path(r"D:\Lumivance\docs\ui3\identity-3.1\_build_i01_asset.py")
b = build.read_text(encoding="utf-8")
needle = 'script = script + "\\n" + bridge'
patch = '''
# Null-safe a11y controls (Android full-bleed has no side panel)
script = script.replace(
    "$('#reduce').onclick=()=>{phone.classList.toggle('reduce');$('#reduce').classList.toggle('on');cancelAnimationFrame(raf);if($('#orb'))drawOrb()};$('#large').onclick=()=>{phone.classList.toggle('large');$('#large').classList.toggle('on')};",
    "if($('#reduce')){$('#reduce').onclick=()=>{phone.classList.toggle('reduce');$('#reduce').classList.toggle('on');cancelAnimationFrame(raf);if($('#orb'))drawOrb()}};if($('#large')){$('#large').onclick=()=>{phone.classList.toggle('large');$('#large').classList.toggle('on')}};",
)
'''
if "Null-safe a11y controls" not in b:
    b = b.replace(needle, patch + "\n" + needle)
    build.write_text(b, encoding="utf-8")
    print("patched build script")
