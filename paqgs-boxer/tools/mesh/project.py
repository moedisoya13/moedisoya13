"""Paint a mesh's head from drawings of it: each drawing is a camera fitted to landmarks (turn, scale, shift) plus a
smooth warp for what the camera cannot explain; a point of the surface takes the drawings that see it, weighted by
how squarely each sees it."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2
from scipy.optimize import least_squares
from scipy.interpolate import RBFInterpolator
from figure import *
from grid import head_cam
from paper import fgmask, crisp
import landmarks as lmk
ART = os.path.join(HERE, '..', 'art') + os.sep

def mesh_points(name, V, F):
    """3D landmarks: each pick unprojected through the depth of its render."""
    top = V[:, 2].max(); keep = V[F, 2].max(1) > top - 0.45; Fh = F[keep]; zbs = {}; out = {}
    for k, (yaw, u, v) in lmk.MESH[name].items():
        if yaw not in zbs: cam = head_cam(V, yaw); zbs[yaw] = (cam, raster(V, Fh, cam)[0])
        cam, zb = zbs[yaw]; ui, vi = int(u), int(v); r = 10; win = zb[vi - r:vi + r + 1, ui - r:ui + r + 1]
        yy, xx = np.nonzero(np.isfinite(win)); dd = (yy - r) ** 2 + (xx - r) ** 2; near = dd <= dd.min() + 2      # (an outline point just off the surface: the nearest of it)
        d = np.min(win[yy[near], xx[near]]); j = np.argmin(dd)
        if dd.min() > 0: u, v = u + xx[j] - r, v + yy[j] - r
        Q = np.array([(u - cam.w / 2) / cam.ppm, d, -(v - cam.h / 2) / cam.ppm]); out[k] = cam.R.T @ Q + cam.c
    # what was picked on one side only: its mirror image across the face's middle
    if 'eyeR' in out and 'eyeL' in out:
        n = out['eyeL'] - out['eyeR']; n[2] = 0; n /= np.linalg.norm(n)
        p0 = np.mean([out[k] for k in ('nose', 'mouth', 'chin', 'brow') if k in out] + [(out['eyeR'] + out['eyeL']) / 2], 0)
        for k in list(out):
            k2 = other(k)
            if k2 != k and k2 not in out: X = out[k]; out[k2] = X - 2 * ((X - p0) @ n) * n
    return out

def other(k):
    """The same landmark on the figure's other side (eyeR <-> eyeL, earR_top <-> earL_top, noseS_R <-> noseS_L)."""
    for a, b in (('eyeR', 'eyeL'), ('mouthR', 'mouthL'), ('earR', 'earL'), ('temR', 'temL'), ('earB_R', 'earB_L')):
        if k.startswith(a): return b + k[len(a):]
        if k.startswith(b): return a + k[len(b):]
    if k.endswith('_R'): return k[:-2] + '_L'
    if k.endswith('_L'): return k[:-2] + '_R'
    return k

def mirrored(lm, W):
    return {other(k): (W - 1 - u, v) for k, (u, v) in lm.items()}

def turn(yaw, pitch, roll):
    c, s_ = np.cos(roll), np.sin(roll); Rr = np.array([[c, 0, -s_], [0, 1, 0], [s_, 0, c]])      # (roll: about the view axis)
    return Rr @ rot(yaw, pitch)

class ArtCam:
    """Sheet pixel of a 3D point: u = s * (R X)_x + tx, v = -s * (R X)_z + ty; depth = (R X)_y (smaller is nearer).
    p = (yaw, pitch, roll [radians], s, tx, ty)."""
    def __init__(self, p): self.p = np.asarray(p, float); self.R = turn(*self.p[:3]); self.s, self.t = self.p[3], self.p[4:6]
    def project(self, X):
        Q = np.asarray(X) @ self.R.T; return np.stack([self.s * Q[..., 0] + self.t[0], -self.s * Q[..., 2] + self.t[1]], -1), Q[..., 1]
    def dir(self): return self.R.T @ np.array([0, -1.0, 0])

def fit(P3, P2, yaw0, lean=None):
    """Weak-perspective camera from landmarks. With few landmarks (fewer than 8) the drawing is taken as drawn level
    (pitch and roll held near nought) so that a handful of points cannot tip it."""
    ks = sorted(set(P3) & set(P2)); X = np.array([P3[k] for k in ks]); Y = np.array([P2[k] for k in ks])
    lean = (len(ks) < 8) if lean is None else lean
    def res(p):
        r = (ArtCam(p).project(X)[0] - Y).ravel()
        return np.r_[r, 40.0 * p[1:3]] if lean else r
    s0 = np.linalg.norm(Y - Y.mean(0)) / max(np.linalg.norm((X - X.mean(0))[:, [0, 2]]), 1e-6)
    p0 = np.r_[np.deg2rad(yaw0), 0, 0, s0, 0, 0]; c = ArtCam(p0).project(X)[0].mean(0); p0[4:6] = Y.mean(0) - c
    sol = least_squares(res, p0); cam = ArtCam(sol.x); E = cam.project(X)[0] - Y
    return cam, ks, X, Y, E

class View:
    def __init__(self, name, key, V, F, P3, flip=False, yaw0=0.0, weight=1.0, smooth=1.0, up=3, lean=None):
        A = lmk.ART[name][key]; img = cv2.imread(ART + A['src']); lm = dict(A['lm'])
        if flip: img = img[:, ::-1].copy(); lm = mirrored(lm, img.shape[1])
        self.img = img; self.weight = weight; self.key = key + ('~' if flip else '')
        self.cam, ks, X, Y, E = fit(P3, lm, yaw0, lean)
        self.ks, self.err = ks, E
        U = self.cam.project(X)[0]
        # what the turn cannot explain: a smooth field through the landmarks' misses
        self.warp = RBFInterpolator(U, -E, kernel='thin_plate_spline', smoothing=smooth)
        # the figure's own pixels (not paper): a wide trust margin inside the outline
        self.fg = fgmask(img)
        # what the drawing's camera sees of the mesh: depth at `up` times the sheet's pixels (unwarped)
        P, D = self.cam.project(V[np.unique(F)]); lo = np.floor(P.min(0)).astype(int) - 2; hi = np.ceil(P.max(0)).astype(int) + 2
        self.lo, self.up = lo, up; c = self
        class _C:
            w, h = int(hi[0] - lo[0]) * up, int(hi[1] - lo[1]) * up
            def project(_, X): P_, D_ = c.cam.project(X); return (P_ - lo) * up, D_
        self.zb = raster(V, F, _C())[0]
        self.hi, self.k = None, 1
    def crispen(self, boxes, k=4):
        """Sample the drawing from `k` times its size, its ink and whites crisp inside `boxes` (sheet pixels, x0 y0 x1 y1)."""
        self.hi, self.k = crisp(self.img, boxes, k), k
    def sample(self, X, N, eps=0.005, see=None):
        """Colour of the drawing at surface points X (normals N), and how much to trust it there. `see` (0..1 per point):
        taken as seen whatever lies in front of it."""
        P, D = self.cam.project(X); q = (P - self.lo) * self.up
        ui = np.clip(q[:, 0].astype(int), 0, self.zb.shape[1] - 1); vi = np.clip(q[:, 1].astype(int), 0, self.zb.shape[0] - 1)
        vis = (D <= self.zb[vi, ui] + eps).astype(np.float32)
        if see is not None: vis = np.maximum(vis, see)
        S = (P + self.warp(P)).astype(np.float32)
        if self.hi is None: col = sample_at(self.img, S[:, 0], S[:, 1]).astype(np.float32)
        else: col = sample_at(self.hi, (S[:, 0] + 0.5) * self.k - 0.5, (S[:, 1] + 0.5) * self.k - 0.5).astype(np.float32)
        inside = sample_at(self.fg, S[:, 0], S[:, 1], cv2.BORDER_CONSTANT, 0)
        face = np.clip(N @ self.cam.dir(), 0, 1)
        return col, vis * inside, face, S
