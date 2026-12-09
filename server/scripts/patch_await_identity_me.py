from pathlib import Path
import re

root = Path(r"D:\Lumivance\server\src")
for path in root.rglob("*.controller.ts"):
    text = path.read_text(encoding="utf-8")
    orig = text
    text = re.sub(
        r"(?<!await )this\.identityService\.(me|logout|assertSpaceAccess)\(",
        r"await this.identityService.\1(",
        text,
    )
    if text == orig:
        continue
    # Promote methods that contain await this.identityService to async
    def fix_method(match: re.Match[str]) -> str:
        indent, async_kw, name, rest = match.group(1), match.group(2), match.group(3), match.group(4)
        body = match.group(5)
        if "await this.identityService." not in body:
            return match.group(0)
        if async_kw:
            return match.group(0)
        return f"{indent}async {name}{rest}{{{body}}}"

    text = re.sub(
        r"(?m)^([ \t]*)(async )?( [a-zA-Z]+| [a-zA-Z]+)\(",
        lambda m: m.group(0),  # placeholder — use clearer pattern below
        text,
    )
    # Clearer: line-based method starts at 2-space indent
    text2 = []
    lines = text.splitlines(keepends=True)
    i = 0
    while i < len(lines):
        line = lines[i]
        m = re.match(r"^  (async )?([a-zA-Z][a-zA-Z0-9]*)\(", line)
        if not m:
            text2.append(line)
            i += 1
            continue
        # collect until matching closing brace at indent 2? Use brace count from this line
        chunk = [line]
        i += 1
        depth = line.count("{") - line.count("}")
        while i < len(lines) and depth > 0:
            chunk.append(lines[i])
            depth += lines[i].count("{") - lines[i].count("}")
            i += 1
        block = "".join(chunk)
        if "await this.identityService." in block and not block.lstrip().startswith("async "):
            # insert async after leading two spaces
            block = "  async " + block[2:]
        text2.append(block)
    text = "".join(text2)
    path.write_text(text, encoding="utf-8")
    print("patched", path)
