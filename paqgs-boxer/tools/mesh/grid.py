"""Gridded renders of one figure's head, to read landmarks off (landmarks.MESH):
  python3 -I tools/mesh/grid.py <name> <statue 1..5> <yaw[,yaw...]>  ->  lm_<name>[statue]_<yaw>.png (gridded), raw_, clay_ (+ .npz with the depth)
in the current folder."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2
from figure import *
def head_cam(V, yaw, pitch=0.0, ppm=2000, w=640, h=760):
    top = V[:, 2].max(); hd = V[V[:, 2] > top - 0.24]
    return Cam(np.deg2rad(yaw), pitch, [np.median(hd[:, 0]), np.median(hd[:, 1]), top - 0.16], ppm, w, h)
def gridded(img, step=40, x0=0, y0=0, k=1):
    g = img.copy(); ov = g.copy()
    for x in range(0, g.shape[1], step * k): cv2.line(ov, (x, 0), (x, g.shape[0]), (0, 255, 0), 1)
    for y in range(0, g.shape[0], step * k): cv2.line(ov, (0, y), (g.shape[1], y), (0, 255, 0), 1)
    g = cv2.addWeighted(ov, 0.45, g, 0.55, 0)
    for x in range(0, g.shape[1], step * k): cv2.putText(g, str(x // k + x0), (x + 2, 11), 0, 0.36, (0, 255, 255), 1)
    for y in range(step * k, g.shape[0], step * k): cv2.putText(g, str(y // k + y0), (2, y - 2), 0, 0.36, (0, 255, 255), 1)
    return g
if __name__ == '__main__':
    name, fig = sys.argv[1], int(sys.argv[2]); V, F, UV, tex = figure(name, fig)
    fig = 1 if fig == FIG[name][0] else fig; N = vnormals(V, F)
    top = V[:, 2].max(); keep = V[F, 2].max(1) > top - 0.45; Fh, UVh = F[keep], UV[keep]
    for yaw in [float(v) for v in sys.argv[3].split(',')]:
        cam = head_cam(V, yaw); zb, tid, bc = raster(V, Fh, cam)
        col = texcol(surface(V, Fh, tid, bc, UVh), tex); sh = shade(surface(V, Fh, tid, bc, N), cam)
        img = np.where((tid >= 0)[..., None], np.clip(col * (0.8 + 0.5 * sh[..., None]), 0, 255), 90).astype(np.uint8)
        clay = np.where((tid >= 0)[..., None], (215 * sh)[..., None].repeat(3, -1), 90).astype(np.uint8)
        cv2.imwrite(f'clay_{name}{"" if fig == 1 else fig}_{int(yaw)}.png', clay)
        cv2.imwrite(f'lm_{name}{"" if fig == 1 else fig}_{int(yaw)}.png', gridded(img)); cv2.imwrite(f'raw_{name}{"" if fig == 1 else fig}_{int(yaw)}.png', img)
        np.savez(f'lm_{name}{"" if fig == 1 else fig}_{int(yaw)}.npz', zb=zb, R=cam.R, c=cam.c, ppm=cam.ppm, w=cam.w, h=cam.h)
