from pathlib import Path

p = Path(
    r"D:\Lumivance\android\app\src\test\java\com\lumivance\app\identity\IdentityBridgeSchemaTest.kt"
)
t = p.read_text(encoding="utf-8")
if "getProfile" not in t:
    t = t.replace(
        'assertTrue("authStatus" in IdentityBridge.ALLOWED)',
        'assertTrue("authStatus" in IdentityBridge.ALLOWED)\n'
        '        assertTrue("getProfile" in IdentityBridge.ALLOWED)\n'
        '        assertTrue("migrationPreview" in IdentityBridge.ALLOWED)\n'
        '        assertTrue("listSessions" in IdentityBridge.ALLOWED)',
    )
    p.write_text(t, encoding="utf-8")
    print("test patched")
else:
    print("test ok")
