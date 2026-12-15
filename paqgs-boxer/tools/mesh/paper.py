"""Where a drawing is (not paper)."""
import numpy as np, cv2
def fgmask(img, tol=18.0, margin=2, hole=400):
    """1 on the drawing, 0 on paper, softened a couple of pixels inside the outline. Patches enclosed by the drawing, smaller
    than `hole` pixels and whiter than the paper are paint (the white of an eye, a highlight), not paper."""
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
    h, w = img.shape[:2]; border = np.concatenate([lab[:8].reshape(-1, 3), lab[-8:].reshape(-1, 3), lab[:, :8].reshape(-1, 3), lab[:, -8:].reshape(-1, 3)])
    paper = np.median(border, 0); d = np.linalg.norm(lab - paper, axis=-1)
    fg = (d > tol).astype(np.uint8); fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab_, st, _ = cv2.connectedComponentsWithStats(1 - fg, connectivity=4)
    small = np.zeros(n, bool); small[1:] = st[1:, cv2.CC_STAT_AREA] < hole
    edge = np.unique(np.r_[lab_[0], lab_[-1], lab_[:, 0], lab_[:, -1]]); small[edge] = False
    # ... and whiter or cooler than the paper: the eyes' whites measure 3 to 11 lighter or 3 to 11 less yellow (Lab),
    # where the paper showing between curls measures as the paper or darker
    cnt = np.bincount(lab_.ravel(), minlength=n).astype(np.float32) + 1e-6
    Lm = np.bincount(lab_.ravel(), lab[..., 0].ravel(), n) / cnt; bm = np.bincount(lab_.ravel(), lab[..., 2].ravel(), n) / cnt
    small &= (Lm > paper[0] + 2) | (bm < paper[2] - 3)
    fg = (fg | small[lab_]).astype(np.uint8)
    dist = cv2.distanceTransform(fg, cv2.DIST_L2, 3)
    return np.clip((dist - margin) / 3.0, 0, 1).astype(np.float32)

def crisp(img, boxes, k=4, r=1.0, w=0.15, edge=(12, 30), pre=0.25, ext=0.5, feather=3):
    """The drawing at `k` times its size (cubic), its edges steepened in place inside each box (sheet pixels x0 y0 x1 y1):
    within `r` sheet pixels a pixel's lightness, between the darkest and the lightest round it, is pushed toward the
    nearer of the two (a smoothstep `w` either side of half way) and takes that one's colour. An edge blurred over a few
    sheet pixels closes at its middle, where the cubic enlargement already runs it straight (no steps or teeth from the
    paper's grain), and every flat region keeps its own colour: the brown under the lower lid stays brown, the white
    meets the ink without a seam. Only where the lightness round a pixel spans more than `edge` (smoothly between the
    two); pixels already near either extreme keep theirs. The extremes are taken `ext` sheet pixels blurred, so that the
    skin's grain leaves no light rim round the ink. Boxes fade out over `feather` sheet pixels."""
    hi = cv2.resize(img, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    R = max(1, int(round(r * k))); ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * R + 1, 2 * R + 1))
    def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
    for x0, y0, x1, y1 in boxes:
        x0, y0, x1, y1 = int(x0), int(y0), int(np.ceil(x1)), int(np.ceil(y1))
        box0 = hi[y0 * k:y1 * k, x0 * k:x1 * k].astype(np.float32)
        sm = cv2.GaussianBlur(box0, (0, 0), pre * k)
        L = cv2.cvtColor(sm.astype(np.uint8), cv2.COLOR_BGR2LAB)[..., 0].astype(np.float32)
        Lmin, Lmax = cv2.erode(L, ker), cv2.dilate(L, ker); span = Lmax - Lmin
        t = np.clip((L - Lmin) / np.maximum(span, 1), 0, 1)
        se = cv2.GaussianBlur(box0, (0, 0), ext * k); dark, light = cv2.erode(se, ker), cv2.dilate(se, ker)
        to = dark + step(0.5 - w, 0.5 + w, t)[..., None] * (light - dark)
        m = (step(*edge, span) * (1 - step(0.6, 0.95, np.abs(2 * t - 1))))[..., None]
        box = box0 + m * (to - box0)
        h, w_ = box.shape[:2]; yy, xx = np.mgrid[0:h, 0:w_]; f = feather * k
        a = np.clip(np.minimum.reduce([xx, yy, w_ - 1 - xx, h - 1 - yy]) / f, 0, 1)[..., None]
        hi[y0 * k:y1 * k, x0 * k:x1 * k] = np.clip(a * box + (1 - a) * box0, 0, 255).astype(np.uint8)
    return hi
