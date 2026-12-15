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
