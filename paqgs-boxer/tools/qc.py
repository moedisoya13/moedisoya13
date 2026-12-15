"""python3 -I tools/qc.py <qcDir>  — the renders of bench/qc.mjs laid out as one sheet a model (<qcDir>/<name>_qc.jpg),
on the grey of the bench, each cut to the figure."""
import sys, glob, os, re
import numpy as np, cv2

d = sys.argv[1]
for name in ('infighter', 'outboxer'):
    rows = []
    for pose in ('sheet', 'guard', 'straight'):
        fs = sorted(glob.glob(f'{d}/{name}_{pose}_*.png'), key=lambda f: int(re.findall(r'_(\d+)\.png', f)[0]))
        ims = []
        for f in fs:
            im = cv2.imread(f, cv2.IMREAD_UNCHANGED); a = im[..., 3:].astype(np.float32) / 255
            rgb = (im[..., :3] * a + np.array([96, 96, 96]) * (1 - a)).astype(np.uint8)
            xs = np.nonzero(a[..., 0].max(0) > 0)[0]; x0, x1 = max(0, xs.min() - 12), min(im.shape[1], xs.max() + 12)
            cv2.putText(rgb, os.path.basename(f)[len(name) + 1:-4], (x0 + 4, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1, cv2.LINE_AA)
            ims.append(rgb[:, x0:x1])
        rows.append(np.hstack(ims))
    w = max(r.shape[1] for r in rows)
    sheet = np.vstack([np.pad(r, ((0, 0), (0, w - r.shape[1]), (0, 0)), constant_values=96) for r in rows])
    cv2.imwrite(f'{d}/{name}_qc.jpg', sheet, [cv2.IMWRITE_JPEG_QUALITY, 88]); print(name, sheet.shape)
