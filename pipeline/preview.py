"""Render data/world.json to pipeline/cache/preview.png for visual QA.
Usage: python3 pipeline/preview.py [scale_px_per_km=0.4] [lon0 lat0 lon1 lat1 crop]"""
import base64, json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from geo import project  # noqa: E402

COLORS = [(28, 58, 110), (52, 98, 160), (70, 130, 190), (122, 178, 74), (196, 184, 110), (226, 206, 92),
          (234, 210, 150), (236, 236, 228), (178, 160, 102), (42, 110, 50), (18, 82, 36), (40, 96, 80),
          (96, 132, 96), (150, 120, 76), (110, 96, 88), (248, 248, 255), (196, 176, 150), (248, 236, 190),
          (120, 120, 120)]


def main():
    args = sys.argv[1:]
    scale = float(args[0]) if args else 0.4
    w = json.load(open(os.path.join(HERE, "..", "data", "world.json")))
    m = w["meta"]; C, R, hr = m["cols"], m["rows"], m["hexR"]
    dec = lambda k, dt: np.frombuffer(base64.b64decode(w[k]), dt)
    terr, st, riv, elev = dec("terrain", np.uint8), dec("state", np.uint8), dec("river", np.uint8), dec("elevation", "<i2")
    hw = math.sqrt(3) * hr
    x0, y0 = m["originX"], m["originY"]
    if len(args) >= 5:
        ax, ay = project(float(args[1]), float(args[4])); bx, by = project(float(args[3]), float(args[2]))
    else:
        ax, ay, bx, by = x0 - hw, y0 - hr, x0 + hw * (C + 1), y0 + 1.5 * hr * R + hr
    W, H = int((bx - ax) * scale), int((by - ay) * scale)
    img = Image.new("RGB", (W, H), (0, 0, 0)); d = ImageDraw.Draw(img)
    P = lambda x, y: ((x - ax) * scale, (y - ay) * scale)
    corners = [(hr * math.cos(math.radians(30 + 60 * k)), hr * math.sin(math.radians(30 + 60 * k))) for k in range(6)]
    for i in range(C * R):
        r, c = divmod(i, C)
        cx = x0 + hw * (c + 0.5 * (r & 1)); cy = y0 + 1.5 * hr * r
        if cx < ax - hw or cx > bx + hw or cy < ay - hr or cy > by + hr:
            continue
        col = COLORS[terr[i]]
        if terr[i] == 18:  # shade outside land by elevation
            g = int(min(200, 90 + elev[i] / 40)); col = (g, g, g)
        d.polygon([P(cx + a, cy + b) for a, b in corners], fill=col)
        if riv[i]:
            px, py = P(cx, cy); rr = scale * hr * 0.25 * riv[i]
            d.ellipse([px - rr, py - rr, px + rr, py + rr], fill=(90, 170, 255))
    lw = max(1, int(scale * 2))
    for b in sorted(w["borders"], key=lambda b: b["kind"] != "district"):  # district lines underneath
        col = {"international": (255, 40, 40), "state": (255, 255, 0), "coast": (0, 0, 0),
               "district": (255, 255, 255)}[b["kind"]]
        d.line([P(*p) for p in b["points"]], fill=col, width=1 if b["kind"] == "district" else lw)
    for rv in w["rivers"]:
        d.line([P(*p) for p in rv["points"]], fill=(0, 220, 255), width=max(1, lw * rv["size"] // 2))
    out = os.path.join(HERE, "cache", "preview.png")
    img.save(out); print(out, img.size)


if __name__ == "__main__":
    main()
