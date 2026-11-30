"""Top-down picture of a probe_edges.py result: walk grid grey, segments coloured by class (walk ok: solid, else dim)."""
import json, sys, math
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, "examples/map")
import level as lv
from probe_terrain import walk_grid
layout, edges, out = sys.argv[1:4]
L = lv.Level.load(layout)
x, z, H, ok = walk_grid(L)
k = 8
img = np.zeros(ok.shape + (3,), np.uint8)
hn = (H - H.min()) / max(1e-6, H.max() - H.min())
img[...] = (60 + 120 * hn)[..., None].astype(np.uint8)
img[~ok] = (28, 28, 38)
im = Image.fromarray(img).resize((ok.shape[1] * k, ok.shape[0] * k), Image.NEAREST)
d = ImageDraw.Draw(im)
col = {"step_up": (90, 200, 90), "mantle": (60, 160, 255), "mantle_hi": (40, 110, 200), "climb": (200, 80, 255), "climb_hi": (255, 80, 200),
       "wall": (140, 0, 0), "off_palette": (90, 40, 40), "step_down": (200, 220, 90), "low_drop": (255, 200, 60),
       "big_drop": (255, 130, 40), "high_drop": (255, 60, 60), "refuse": (110, 0, 0)}
sx, sz = L.size
P = lambda px, pz: ((px + sx / 2) / 0.25 * k, (pz + sz / 2) / 0.25 * k)
E = json.load(open(edges))
for s in E["segments"]:
    c = col.get(s["cls"], (255, 255, 255))
    if not s["walk"]:
        c = tuple(v // 3 for v in c)
    off = 3 if s["dir"] == "up" else -3
    f = math.radians(s["facing"])
    ox, oz = (math.cos(f) * off, math.sin(f) * off) if s["dir"] == "down" else (-math.cos(f) * -off, -math.sin(f) * -off)
    a, b = P(s["x0"], s["z0"]), P(s["x1"], s["z1"])
    d.line([(a[0] + ox, a[1] + oz), (b[0] + ox, b[1] + oz)], fill=c, width=3)
for r in E["rocks"]:
    c = (80, 255, 255) if r["cls"] in ("vault", "vault_hi", "hop_over") and r["walk"] else (90, 90, 90)
    p = P(*r["at"])
    d.ellipse([p[0] - 6, p[1] - 6, p[0] + 6, p[1] + 6], outline=c, width=2)
im.save(out)
print("wrote", out, im.size)
