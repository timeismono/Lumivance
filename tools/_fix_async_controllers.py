# -*- coding: utf-8 -*-
"""Mark Nest controller methods async when they await identityService."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(r"D:\Lumivance\server\src")
METHOD_RE = re.compile(
    r"^(\s*)(public\s+|private\s+|protected\s+)?(async\s+)?([A-Za-z_][\w]*)\s*\("
)


def patch_file(path: Path) -> int:
    text = path.read_text(encoding="utf-8")
    lines = text.splitlines(keepends=True)
    changed = 0
    for i, line in enumerate(lines):
        if "await this.identityService" not in line and "await this.identity." not in line:
            continue
        j = i - 1
        while j >= 0:
            raw = lines[j]
            s = raw.strip()
            if (
                not s
                or s.startswith("@")
                or s.startswith("//")
                or s.startswith("/*")
                or s.startswith("*")
                or s.startswith(")")
                or s.startswith("{")
                or s.startswith("@Body")
                or s.startswith("@Headers")
                or s.startswith("@Param")
                or s.startswith("@Query")
                or s.startswith("@Req")
                or s.startswith("@Res")
            ):
                j -= 1
                continue
            m = METHOD_RE.match(raw)
            if m:
                if not m.group(3):
                    new_line = re.sub(
                        r"^(\s*(?:public\s+|private\s+|protected\s+)?)([A-Za-z_][\w]*)\s*\(",
                        r"\1async \2(",
                        raw,
                        count=1,
                    )
                    if new_line != raw:
                        lines[j] = new_line
                        changed += 1
                break
            # Keep walking — may be multi-line params without decorator prefix
            if s.endswith(",") or s.endswith("(") or ":" in s:
                j -= 1
                continue
            break
    if changed:
        path.write_text("".join(lines), encoding="utf-8")
    return changed


def main() -> None:
    total = 0
    for path in sorted(ROOT.rglob("*.controller.ts")):
        n = patch_file(path)
        if n:
            print(f"{path.relative_to(ROOT)}: +async x{n}")
            total += n
    print(f"total methods patched: {total}")


if __name__ == "__main__":
    main()
