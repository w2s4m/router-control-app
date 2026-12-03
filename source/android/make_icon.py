#!/usr/bin/env python3
"""Generate the launcher icon for WESAM Router Control.

Dark rounded square, white router body with antennae, cyan Wi-Fi arcs.
Drawn at 4x supersampling, then exported at all mipmap densities.
"""
from PIL import Image, ImageDraw

SS = 2048  # supersampled canvas
OUT_SIZES = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}

img = Image.new("RGBA", (SS, SS), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# --- background: vertical gradient inside a rounded square -------------
top = (10, 17, 32)       # #0A1120
bottom = (23, 42, 74)    # #172A4A
radius = int(SS * 0.22)
bg = Image.new("RGBA", (SS, SS), (0, 0, 0, 0))
bd = ImageDraw.Draw(bg)
for y in range(SS):
    t = y / SS
    c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)) + (255,)
    bd.line([(0, y), (SS, y)], fill=c)
mask = Image.new("L", (SS, SS), 0)
md = ImageDraw.Draw(mask)
md.rounded_rectangle([0, 0, SS - 1, SS - 1], radius=radius, fill=255)
img.paste(bg, (0, 0), mask)
d = ImageDraw.Draw(img)

# subtle inner border
d.rounded_rectangle([int(SS*0.012)]*2 + [SS - int(SS*0.012) - 1]*2,
                    radius=radius, outline=(255, 255, 255, 40),
                    width=int(SS * 0.008))

cx = SS // 2
white = (245, 248, 252, 255)
cyan = (56, 189, 248, 255)   # #38BDF8
teal = (45, 212, 191, 255)   # #2DD4BF

# --- Wi-Fi arcs ----------------------------------------------------------
arc_cy = int(SS * 0.56)
for i, r in enumerate((int(SS*0.13), int(SS*0.21), int(SS*0.29))):
    col = cyan if i < 2 else teal
    d.arc([cx - r, arc_cy - r, cx + r, arc_cy + r],
          start=225, end=315, fill=col, width=int(SS * 0.045))
# signal dot
dr = int(SS * 0.035)
d.ellipse([cx - dr, arc_cy - dr, cx + dr, arc_cy + dr], fill=cyan)

# --- router body ---------------------------------------------------------
body_y0, body_y1 = int(SS * 0.60), int(SS * 0.76)
body_x0, body_x1 = int(SS * 0.20), int(SS * 0.80)
# antennae (behind body)
ant_w = int(SS * 0.028)
for ax in (int(SS * 0.30), int(SS * 0.70)):
    d.line([(ax, body_y0 + int(SS*0.02)), (ax, int(SS * 0.40))],
           fill=white, width=ant_w)
    tr = int(SS * 0.026)
    ty = int(SS * 0.40)
    d.ellipse([ax - tr, ty - tr, ax + tr, ty + tr], fill=white)
# body bar
d.rounded_rectangle([body_x0, body_y0, body_x1, body_y1],
                    radius=int(SS * 0.05), fill=white)
# status LEDs on the body
led_y = (body_y0 + body_y1) // 2
for i, lx in enumerate((0.32, 0.44, 0.56)):
    x = int(SS * lx)
    r = int(SS * 0.020)
    d.ellipse([x - r, led_y - r, x + r, led_y + r],
              fill=teal if i else cyan)
# power glyph dot on the right of the body
x = int(SS * 0.70)
r = int(SS * 0.020)
d.ellipse([x - r, led_y - r, x + r, led_y + r], fill=(10, 17, 32, 255))

master = img.resize((512, 512), Image.LANCZOS)
master.save("icon-512.png")
print("saved icon-512.png")

import os
for folder, size in OUT_SIZES.items():
    path = os.path.join("res", folder)
    os.makedirs(path, exist_ok=True)
    img.resize((size, size), Image.LANCZOS).save(os.path.join(path, "ic_launcher.png"))
    print("saved", os.path.join(path, "ic_launcher.png"), size)
