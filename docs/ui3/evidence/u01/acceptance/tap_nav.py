import re
import subprocess
import sys

ADB = ["C:\\Android\\Sdk\\platform-tools\\adb.exe", "-s", "127.0.0.1:16384"]
XML = r"D:\Lumivance\docs\ui3\evidence\u01\acceptance\ui.xml"


def run(*args):
    return subprocess.check_output([*ADB, *args], stderr=subprocess.STDOUT)


def dump():
    run("shell", "uiautomator", "dump", "/sdcard/ui.xml")
    run("pull", "/sdcard/ui.xml", XML)


def find_center(label: str):
    text = open(XML, encoding="utf-8").read()
    # text attribute may appear before or after bounds in the node
    pat = rf'text="{re.escape(label)}"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"'
    m = re.search(pat, text)
    if not m:
        pat2 = rf'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"[^>]*text="{re.escape(label)}"'
        m = re.search(pat2, text)
    if not m:
        # parent clickable node often wraps TextView; find TextView then nearby clickable bounds
        m = re.search(
            rf'<node[^>]*text="{re.escape(label)}"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',
            text,
        )
    if not m:
        return None
    x1, y1, x2, y2 = map(int, m.groups())
    return (x1 + x2) // 2, (y1 + y2) // 2


def tap_label(label: str):
    dump()
    pt = find_center(label)
    print(label, pt)
    if not pt:
        sys.exit(2)
    run("shell", "input", "tap", str(pt[0]), str(pt[1]))


if __name__ == "__main__":
    tap_label(sys.argv[1])
