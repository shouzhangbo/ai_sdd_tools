#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate an animated architecture GIF for the knowledge-init skill.

Shows the full loop: 数据源 -> knowledge-init 管线 -> 三模知识库存储
-> 下游消费 -> 交付回流 -> (loop).
"""
import os
from PIL import Image, ImageDraw, ImageFont

W, H = 1280, 720
FPS_MS = 110

# ---------- font ----------
def load_font(size):
    for p in [
        "/System/Library/Fonts/PingFang.ttc",
        "/System/Library/Fonts/Hiragino Sans GB.ttc",
        "/System/Library/Fonts/STHeiti Light.ttc",
        "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
    ]:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()

F_TITLE = load_font(34)
F_BAND = load_font(24)
F_BOX = load_font(21)
F_SMALL = load_font(17)
F_TINY = load_font(14)

# ---------- palette ----------
BG = (13, 17, 28)
PANEL = (22, 28, 44)
PANEL_HI = (34, 44, 68)
LINE = (60, 72, 104)
TXT = (226, 232, 244)
DIM = (110, 122, 150)
GOLD = (255, 200, 87)
GREEN = (88, 214, 141)
BLUE = (96, 165, 250)
PURPLE = (186, 140, 250)
RED = (248, 113, 113)
CYAN = (103, 232, 249)

# stage x-centers (5 stages)
stages = [
    (150, "数据源", ["代码库扫描", "Git Diff/历史", "用户输入", "既有文档", "规范文档"], BLUE),
    (360, "knowledge-init 管线", ["指纹采集 → 业务逆向", "技术索引 → 用户验证", "索引构建 → 手册生成"], GOLD),
    (570, "三模知识库存储", ["business/ 业务域", "tech/ 技术域", "manual/ 工程手册", "INDEX.md 双维索引"], GREEN),
    (780, "下游消费", ["prd-generate", "tech-generate", "task-planner", "task-executor"], PURPLE),
    (990, "交付回流", ["delivery-archive 归档", "ADRs/PRD/设计回写", "KB-HUMAN 保护"], CYAN),
]

stage_w = 190
stage_h = 300
stage_y = 130

def box(d, x, y, w, h, fill, outline, r=14, width=3):
    d.rounded_rectangle([x, y, x + w, y + h], radius=r, fill=fill, outline=outline, width=width)

def arrow(d, x1, y1, x2, y2, color, width=4, head=14):
    d.line([x1, y1, x2, y2], fill=color, width=width)
    import math
    ang = math.atan2(y2 - y1, x2 - x1)
    for s in (-1, 1):
        a2 = ang + s * math.radians(155)
        d.line([x2, y2, x2 + head * math.cos(a2), y2 + head * math.sin(a2)], fill=color, width=width)

def text_c(d, x, y, s, font, fill):
    bb = d.textbbox((0, 0), s, font=font)
    d.text((x - (bb[2] - bb[0]) / 2, y - (bb[3] - bb[1]) / 2), s, font=font, fill=fill)

def draw_base(d, t):
    d.rectangle([0, 0, W, H], fill=BG)
    # top band
    d.rectangle([0, 0, W, 76], fill=PANEL)
    text_c(d, W // 2, 38, "knowledge-init 知识库引擎 · 架构全景", F_TITLE, GOLD)
    # subtitle
    text_c(d, W // 2, 96, "数据从哪来 → 如何加工 → 存到哪 → 被谁消费 → 如何回流（闭合循环）", F_SMALL, DIM)
    # stage boxes
    for (cx, name, items, color) in stages:
        active = t >= 0 and (name != "")
        # activation timing per stage index
        idx = [s[0] for s in stages].index(cx)
        hi = (t // 12) >= idx
        fill = PANEL_HI if hi else PANEL
        outline = color if hi else LINE
        box(d, cx - stage_w // 2, stage_y, stage_w, stage_h, fill, outline, width=3)
        text_c(d, cx, stage_y + 34, name, F_BAND, color if hi else TXT)
        y0 = stage_y + 80
        for it in items:
            text_c(d, cx, y0, it, F_SMALL if len(it) <= 14 else F_TINY, TXT if hi else DIM)
            y0 += 52
    # loop arrow (feedback from stage 5 back to stage 1) bottom
    yb = stage_y + stage_h + 60
    d.line([990, stage_y + stage_h + 4, 990, yb], fill=LINE, width=3)
    d.line([990, yb, 150, yb], fill=LINE, width=3)
    d.line([150, yb, 150, stage_y + stage_h + 4], fill=LINE, width=3)
    arrow(d, 150, yb, 150, stage_y + stage_h + 2, LINE, width=3)
    text_c(d, 570, yb - 14, "增量更新 / 交付回流：知识库随代码与交付持续进化", F_SMALL, DIM)

def dot_pos(t):
    """Return (x, y) of the travelling data-packet, plus stage highlight index."""
    seg = t % 60
    xs = [s[0] for s in stages]
    cy = stage_y + stage_h // 2
    if seg < 12:          # src -> pipeline
        f = seg / 12
        return xs[0] + (xs[1] - xs[0]) * f, cy, 0
    if seg < 24:          # pipeline -> storage
        f = (seg - 12) / 12
        return xs[1] + (xs[2] - xs[1]) * f, cy, 1
    if seg < 36:          # storage -> consumers
        f = (seg - 24) / 12
        return xs[2] + (xs[3] - xs[2]) * f, cy, 2
    if seg < 48:          # consumers -> feedback
        f = (seg - 36) / 12
        return xs[3] + (xs[4] - xs[3]) * f, cy, 3
    # feedback loop back to source
    f = (seg - 48) / 12
    x4, yb = xs[4], stage_y + stage_h + 60
    if f < 0.34:
        return x4, cy + (yb - cy) * (f / 0.34), 4
    if f < 0.72:
        return x4 + (xs[0] - x4) * ((f - 0.34) / 0.38), yb, 4
    return xs[0], yb - (yb - (cy + 40)) * ((f - 0.72) / 0.28), 4

def frame(t):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    draw_base(d, t)
    x, y, hi = dot_pos(t)
    # data packet
    r = 13 + 3 * ((t // 3) % 2)
    d.ellipse([x - r, y - r, x + r, y + r], fill=GOLD)
    d.ellipse([x - r + 4, y - r + 4, x + r - 4, y + r - 4], fill=(255, 236, 170))
    # stage highlight glow
    cx = [s[0] for s in stages][hi]
    color = [s[3] for s in stages][hi]
    d.rounded_rectangle([cx - stage_w // 2 - 8, stage_y - 8, cx + stage_w // 2 + 8, stage_y + stage_h + 8],
                        radius=20, outline=color, width=5)
    return img

def main():
    out = os.path.join(os.path.dirname(__file__), "knowledge-init-architecture.gif")
    frames = [frame(t) for t in range(60)]
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=FPS_MS, loop=0, optimize=False)
    print("saved:", out, os.path.getsize(out), "bytes")

if __name__ == "__main__":
    main()
