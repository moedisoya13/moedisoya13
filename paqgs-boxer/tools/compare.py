"""python3 -I tools/compare.py <debugDir> <checkDir> — how close the splats' bind pose is to the sheet.

Compares, above the shoe collar (the shoes are folded forward on purpose), the render against the
matted source: silhouette IoU, and PSNR / mean absolute error of the colours inside both."""
import sys, json, numpy as np, cv2
dbg, chk = sys.argv[1:3]
for name in ('infighter', 'outboxer'):
    m = json.load(open(f'{dbg}/{name}_map.json'))
    src = cv2.imread(f'{dbg}/{name}_front_src.png'); r = cv2.imread(f'{chk}/{name}_front.png', cv2.IMREAD_UNCHANGED)
    fg = src.max(-1) > 0; ra = r[..., 3] > 127
    rows = slice(0, int(m['collar']) - 2)
    a, b = fg[rows], ra[rows]
    iou = (a & b).sum() / (a | b).sum()
    both = a & b
    d = src[rows][both].astype(float) - r[rows][..., :3][both].astype(float)
    mse = (d ** 2).mean(); psnr = 10 * np.log10(255 ** 2 / mse)
    # the same after a 2 px blur of both: how much of the error is splat grain rather than drift
    bl = lambda im: cv2.GaussianBlur(im.astype(np.float32), (0, 0), 2)
    d2 = bl(src)[rows][both] - bl(r[..., :3])[rows][both]; psnr2 = 10 * np.log10(255 ** 2 / (d2 ** 2).mean())
    # as the game shows him: the figure about 450 px tall
    f = 450 / (m['sole'] - m['top']); sm = lambda im: cv2.resize(im.astype(np.float32), None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
    w_ = sm(both.astype(np.float32)[..., None] * np.ones((1, 1, 3), np.float32)) > 0.98
    paper = np.array([236, 240, 242], np.float32)
    A = sm(np.where(fg[..., None], src, paper)[rows]); Bm = sm(np.where(ra[..., None], r[..., :3], paper)[rows])
    d3 = (A - Bm)[w_[..., 0]]; psnr3 = 10 * np.log10(255 ** 2 / (d3 ** 2).mean())
    d4 = (A - Bm); psnr4 = 10 * np.log10(255 ** 2 / (d4 ** 2).mean())
    print(f'  at game scale ({f:.2f}x): interior {psnr3:.1f} dB, whole frame incl. silhouette {psnr4:.1f} dB')
    print(f'{name}: silhouette IoU {iou:.4f} · colour PSNR {psnr:.1f} dB (MAE {np.abs(d).mean():.2f}/255) · after 2 px blur {psnr2:.1f} dB · {int(both.sum())} px')
    paper = np.full_like(src, (236, 240, 242))
    comp = np.where(ra[..., None], r[..., :3], paper); s2 = np.where(fg[..., None], src, paper)
    diff = np.clip(np.abs(s2.astype(int) - comp.astype(int)) * 3, 0, 255).astype(np.uint8)
    cv2.imwrite(f'{chk}/{name}_cmp.png', np.hstack([s2, comp, diff]))
