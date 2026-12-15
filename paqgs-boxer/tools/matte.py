"""Foreground matte for a figure painted on plain paper.
Background = paper-coloured pixels connected to the image border (so the white of a sock or a
shoe, enclosed by the figure, stays), refined with GrabCut; `keep`/`drop` rectangles fix the
places where white kit touches the paper or where the sheet has notes and cast shadows; `carve`
rectangles, the stretches of the outline whose nicks hold paper that was taken for the figure."""
import numpy as np, cv2

def matte(bgr, box, tol=4.5, drop=(), keep=(), grab=True, hole=3.0, close=(), carve=()):
    x0, y0, x1, y1 = box
    im = bgr[y0:y1, x0:x1]
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
    # paper colour: median of the border ring
    ring = np.concatenate([lab[:6].reshape(-1, 3), lab[-6:].reshape(-1, 3), lab[:, :6].reshape(-1, 3), lab[:, -6:].reshape(-1, 3)])
    paper = np.median(ring, axis=0)
    sm = cv2.GaussianBlur(lab, (0, 0), 1.2)
    d = np.sqrt((((sm - paper) * np.array([0.6, 1.6, 1.6])) ** 2).sum(-1))
    cand = (d < tol).astype(np.uint8)
    for (a, b, c, e) in drop: cand[b - y0:e - y0, a - x0:c - x0] = 1
    for (a, b, c, e) in keep: cand[b - y0:e - y0, a - x0:c - x0] = 0
    # background = candidate pixels reachable from the border
    h, w = cand.shape
    ff = np.zeros((h + 2, w + 2), np.uint8)
    seed = cand.copy()
    pad = cv2.copyMakeBorder(seed, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    cv2.floodFill(pad, np.zeros((h + 4, w + 4), np.uint8), (0, 0), 2)
    bg = (pad[1:-1, 1:-1] == 2)
    fg = (~bg).astype(np.uint8)
    for (a, b, c, e) in drop: fg[b - y0:e - y0, a - x0:c - x0] = 0
    # paper seen through the figure (between an arm and the body, between the legs): enclosed
    # regions whose colour is the paper's; the white of the kit is measurably off it
    n, lb, st, _ = cv2.connectedComponentsWithStats(((d < 9) & (fg > 0)).astype(np.uint8))
    for i in range(1, n):
        if st[i, 4] > 300 and d[lb == i].mean() < hole: fg[lb == i] = 0
    gaps = fg == 0
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    # keep the big connected pieces only
    n, lb, st, _ = cv2.connectedComponentsWithStats(fg)
    big = [i for i in range(1, n) if st[i, 4] > 0.002 * h * w]
    fg = np.isin(lb, big).astype(np.uint8)
    if grab:
        m = np.where(fg > 0, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8)
        m[cv2.erode(fg, np.ones((9, 9), np.uint8)) > 0] = cv2.GC_FGD
        m[cv2.dilate(fg, np.ones((9, 9), np.uint8)) == 0] = cv2.GC_BGD
        m[(d > 14) & (fg > 0)] = cv2.GC_FGD
        for (a, b, c, e) in drop: m[b - y0:e - y0, a - x0:c - x0] = cv2.GC_BGD
        cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 3, cv2.GC_INIT_WITH_MASK)
        fg = ((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)).astype(np.uint8)
        n, lb, st, _ = cv2.connectedComponentsWithStats(fg)
        big = [i for i in range(1, n) if st[i, 4] > 0.002 * h * w]
        fg = np.isin(lb, big).astype(np.uint8)
    # white kit that touches the paper leaks: close and fill inside the given rectangles
    for (a, b, c, e) in close:
        r = fg[b - y0:e - y0, a - x0:c - x0]
        r2 = cv2.morphologyEx(r, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
        ff = cv2.copyMakeBorder(r2, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=0)
        cv2.floodFill(ff, None, (0, 0), 2)
        r[...] = np.maximum(r, (ff[1:-1, 1:-1] != 2).astype(np.uint8))
    # paper in a narrow nick of the outline (between the trunks' legs, in an armpit, between a forearm and the hip)
    # that the cut smoothed over: inside the given rectangles, a patch of the paper's own colour that lies on the
    # outline is paper (white kit is told from paper by where it is: the rectangles keep clear of it)
    if carve:
        near = cv2.dilate((fg == 0).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        n, lb, st, cen = cv2.connectedComponentsWithStats(((d < tol) & (fg > 0)).astype(np.uint8))
        for i in range(1, n):
            if st[i, 4] < 12: continue
            px, py = cen[i][0] + x0, cen[i][1] + y0
            if not any(a <= px < c and b <= py < e for (a, b, c, e) in carve): continue
            mk = lb == i
            if (mk & near).any() and d[mk].mean() < 4.0: fg[mk] = 0
    # one figure: the largest piece
    n, lb, st, _ = cv2.connectedComponentsWithStats(fg)
    if n > 2: fg = (lb == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8)
    return im, fg, paper

if __name__ == '__main__':
    import sys
    name = sys.argv[1]
    bgr = cv2.imread(f'src/{name}.png')
    box = tuple(map(int, sys.argv[2:6]))
    im, fg, paper = matte(bgr, box)
    vis = im.copy(); vis[fg == 0] = (vis[fg == 0] * 0.25 + np.array([255, 0, 255]) * 0.75).astype(np.uint8)
    cv2.imwrite(sys.argv[6], vis); print(fg.sum(), paper)
