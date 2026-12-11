"""Check the merged application manifest and source trust boundaries for internal APKs."""
import sys
from pathlib import Path
from xml.etree import ElementTree

manifest = Path(sys.argv[1])
android = "{http://schemas.android.com/apk/res/android}"
app = ElementTree.parse(manifest).find("application")
activities = [node for node in app if node.tag in ("activity", "activity-alias")]
public = [node.get(android + "name") for node in activities if node.get(android + "exported") == "true"]
assert public == ["com.lumivance.app.LauncherActivity"], public
launchers = [node.get(android + "name") for node in activities
             if any(category.get(android + "name") == "android.intent.category.LAUNCHER"
                    for category in node.findall("intent-filter/category"))]
assert launchers == public
assert app.get(android + "icon") and app.get(android + "roundIcon")
assert all(node.find("intent-filter/data") is None for node in activities)
root = Path(__file__).resolve().parents[1] / "android/app/src/main/java/com/lumivance/app"
launcher = (root / "LauncherActivity.kt").read_text(encoding="utf8")
assert "Intent(this, IdentityExperienceActivity::class.java)" in launcher
assert all(word not in launcher for word in ("getIntent(", "intent.", "putExtra", "getStringExtra", "getBooleanExtra"))
identity = (root / "identity/IdentityExperienceActivity.kt").read_text(encoding="utf8")
assert all(word not in identity for word in ("resetForDebug", "EXTRA_AUTO_GUEST", "EXTRA_API_BASE"))
for relative in ("identity/IdentityExperienceActivity.kt", "hybrid/HybridActivity.kt"):
    assert "!isMainFrame || sourceOrigin.toString() !=" in (root / relative).read_text(encoding="utf8")
print("PASS: one exported activity and launcher; no data deep link; branded icons; no forwarded external arguments; identity debug resets removed; top-frame origin checks present.")
