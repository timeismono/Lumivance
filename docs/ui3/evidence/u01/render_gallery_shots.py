#!/usr/bin/env python3
"""Token-faithful Design Gallery stills (no ADB device). Colors match LumiPalette."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent

THEMES = {
    "light": {
        "bg": (247, 247, 242),
        "surface": (255, 254, 250),
        "text": (32, 41, 37),
        "muted": (104, 118, 111),
        "line": (220, 227, 217),
        "accent": (51, 94, 80),
        "soft": (227, 237, 227),
        "on_accent": (247, 247, 242),
        "gold": (146, 116, 70),
        "danger": (155, 74, 60),
        "success": (47, 107, 79),
        "title": "Design Gallery · 暖白",
        "file": "gallery-light-default.png",
        "font_scale": 1.0,
    },
    "dark": {
        "bg": (16, 29, 26),
        "surface": (25, 43, 37),
        "text": (237, 242, 231),
        "muted": (162, 182, 170),
        "line": (53, 75, 66),
        "accent": (179, 216, 192),
        "soft": (38, 63, 51),
        "on_accent": (16, 29, 26),
        "gold": (224, 188, 120),
        "danger": (217, 137, 124),
        "success": (143, 203, 170),
        "title": "Design Gallery · 深森林夜色",
        "file": "gallery-dark-forest.png",
        "font_scale": 1.0,
    },
    "hc": {
        "bg": (255, 255, 255),
        "surface": (255, 255, 255),
        "text": (16, 24, 16),
        "muted": (48, 59, 50),
        "line": (88, 106, 93),
        "accent": (21, 79, 54),
        "soft": (229, 244, 232),
        "on_accent": (255, 255, 255),
        "gold": (114, 80, 0),
        "danger": (122, 46, 36),
        "success": (14, 92, 56),
        "title": "Design Gallery · 高对比",
        "file": "gallery-high-contrast.png",
        "font_scale": 1.0,
    },
    "large": {
        "bg": (247, 247, 242),
        "surface": (255, 254, 250),
        "text": (32, 41, 37),
        "muted": (104, 118, 111),
        "line": (220, 227, 217),
        "accent": (51, 94, 80),
        "soft": (227, 237, 227),
        "on_accent": (247, 247, 242),
        "gold": (146, 116, 70),
        "danger": (155, 74, 60),
        "success": (47, 107, 79),
        "title": "Design Gallery · 大字号",
        "file": "gallery-large-type.png",
        "font_scale": 1.35,
    },
}


def font(size: int):
    for name in (
        "C:/Windows/Fonts/msyh.ttc",
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arial.ttf",
    ):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def round_rect(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def render(theme: dict):
    w, h = 390, 844
    s = theme["font_scale"]
    img = Image.new("RGB", (w, h), theme["bg"])
    d = ImageDraw.Draw(img)
    f_title = font(int(22 * s))
    f_body = font(int(15 * s))
    f_cap = font(int(12 * s))
    f_btn = font(int(14 * s))

    # top bar
    d.text((20, 48), "←  " + theme["title"], fill=theme["text"], font=f_title)
    d.text((20, 88), "Living Light · Debug Gallery（token-faithful）", fill=theme["muted"], font=f_cap)

    y = 120
    d.text((20, y), "主题与动效", fill=theme["text"], font=f_body)
    y += int(36 * s)
    # chips
    for i, label in enumerate(["跟随系统", "暖白", "夜色"]):
        x0 = 20 + i * 110
        selected = (label == "暖白" and theme is THEMES["light"]) or (
            label == "夜色" and theme is THEMES["dark"]
        ) or (label == "暖白" and theme is THEMES["hc"]) or (
            label == "暖白" and theme is THEMES["large"]
        )
        bg = theme["soft"] if selected else theme["surface"]
        ol = theme["accent"] if selected else theme["line"]
        round_rect(d, (x0, y, x0 + 100, y + int(34 * s)), 18, bg, ol, 1)
        d.text((x0 + 14, y + 8), label, fill=theme["accent"] if selected else theme["text"], font=f_cap)

    y += int(50 * s)
    d.text((20, y), "减少动效 / 低性能降级", fill=theme["muted"], font=f_cap)
    y += int(28 * s)
    # switch track
    round_rect(d, (20, y, 68, y + 28), 14, theme["accent"])
    d.ellipse((42, y + 2, 66, y + 26), fill=theme["on_accent"])

    y += 48
    d.text((20, y), "按钮与输入", fill=theme["text"], font=f_body)
    y += int(34 * s)
    round_rect(d, (20, y, 110, y + int(40 * s)), 20, theme["accent"])
    d.text((42, y + 10), "主要", fill=theme["on_accent"], font=f_btn)
    round_rect(d, (122, y, 212, y + int(40 * s)), 20, theme["soft"], theme["line"], 1)
    d.text((144, y + 10), "次要", fill=theme["text"], font=f_btn)
    round_rect(d, (224, y, 314, y + int(40 * s)), 20, theme["danger"])
    d.text((246, y + 10), "危险", fill=theme["on_accent"], font=f_btn)

    y += int(56 * s)
    round_rect(d, (20, y, 370, y + int(52 * s)), 16, theme["surface"], theme["accent"], 2)
    d.text((36, y + 8), "示例输入", fill=theme["muted"], font=f_cap)
    d.text((36, y + 26), "和 Lumi 说说话", fill=theme["muted"], font=f_body)

    y += int(72 * s)
    d.text((20, y), "表面与状态", fill=theme["text"], font=f_body)
    y += int(32 * s)
    round_rect(d, (20, y, 370, y + int(72 * s)), 24, theme["surface"], theme["line"], 1)
    d.text((36, y + 16), "LumiSurface", fill=theme["text"], font=f_body)
    d.text((36, y + 40), "安静内容面", fill=theme["muted"], font=f_cap)

    y += int(88 * s)
    glass = tuple(int(c * 0.9 + theme["bg"][i] * 0.1) for i, c in enumerate(theme["surface"]))
    round_rect(d, (20, y, 370, y + int(72 * s)), 28, glass, theme["line"], 1)
    d.text((36, y + 16), "LumiGlassSurface", fill=theme["text"], font=f_body)
    d.text((36, y + 40), "玻璃质感 · 导航 / Orb 周边", fill=theme["muted"], font=f_cap)

    y += int(92 * s)
    for i, (label, color) in enumerate(
        [
            ("进行中", theme["accent"]),
            ("成功", theme["success"]),
            ("待审批", theme["gold"]),
            ("失败", theme["danger"]),
        ]
    ):
        x0 = 20 + i * 90
        round_rect(d, (x0, y, x0 + 84, y + int(28 * s)), 14, theme["soft"])
        d.ellipse((x0 + 8, y + 10, x0 + 16, y + 18), fill=color)
        d.text((x0 + 20, y + 6), label, fill=color, font=f_cap)

    y += int(48 * s)
    d.text((20, y), "空态 · 没有需要处理的事项。", fill=theme["muted"], font=f_cap)
    y += int(28 * s)
    d.text((20, y), "错误态 · 无法加载示例内容。", fill=theme["danger"], font=f_cap)

    # footer watermark
    d.text(
        (20, h - 36),
        "U01 · no device · token-faithful render",
        fill=theme["muted"],
        font=f_cap,
    )
    path = OUT / theme["file"]
    img.save(path, "PNG")
    print("wrote", path)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for theme in THEMES.values():
        render(theme)


if __name__ == "__main__":
    main()
