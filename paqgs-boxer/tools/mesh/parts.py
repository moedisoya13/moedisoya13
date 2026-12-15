"""The pieces of a figure. The second 3D source (<SRC>/<name>_2/model.fbx, from tools/art/<file>_2.fbx) is the same
mesh as the first, split into pieces (objects named `_part_N`): the gloves, the head, the hair, the waistband, the
trunks, the socks and the shoes each apart, the bare skin in patches like muscles. Each triangle of figure() takes the
piece it lies on."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
from scipy.spatial import cKDTree
from fbx import read, find, child, load
from figure import SRC

def pieces(path):
    """Each object of a multi-object FBX: its triangles (a fan per polygon) with its vertices moved by its translation
    (the pieces are not turned or scaled)."""
    ver, top = read(path); objs = [t for t in top if t[0] == 'Objects'][0][2]
    conn = [c[1] for c in [t for t in top if t[0] == 'Connections'][0][2]]
    geo = {o[1][0]: o for o in objs if o[0] == 'Geometry'}; mod = {o[1][0]: o for o in objs if o[0] == 'Model'}
    g2m = {c[1]: c[2] for c in conn if c[0] == 'OO' and c[1] in geo and c[2] in mod}
    out = []
    for gid, g in geo.items():
        m = mod[g2m[gid]]; P = {p[1][0]: p[1][4:] for p in find(child(m, 'Properties70')[2], 'P')}
        assert not any(P.get(k) and np.any(np.array(P[k], float) != d) for k, d in (('Lcl Rotation', 0), ('Lcl Scaling', 1)))
        V = child(g, 'Vertices')[1][0].reshape(-1, 3).astype(np.float64) + np.array(P.get('Lcl Translation', [0, 0, 0]), float)
        idx = child(g, 'PolygonVertexIndex')[1][0].copy(); ends = idx < 0; idx[ends] = -idx[ends] - 1
        T = []; s = 0
        for e in np.nonzero(ends)[0]:
            T += [(idx[s], idx[k], idx[k + 1]) for k in range(s + 1, e)]; s = e + 1
        out.append((V, np.array(T, int).reshape(-1, 3)))
    return out

def part_of(name, F, O):
    """Per triangle of figure(name, origin=True) (triangles F, source triangles O): its piece (an index into pieces()).
    A source triangle takes the piece whose triangle has the nearest middle (the second source lies on the first but
    for a shift of 1e-4 of the sheet's units, taken off first; the infighter's pieces are closed by caps inside the body,
    whose middles are far from any of the surface's); a triangle added to close a hole, or without a twin, the piece of
    one beside it."""
    g = load(os.path.join(SRC, name, 'model.fbx')); Vs = g['V']; Fs = g['idx'].reshape(-1, 3)
    P = pieces(os.path.join(SRC, name + '_2', 'model.fbx'))
    V2 = np.concatenate([V for V, _ in P]); C2 = []; pid = []; o = 0
    for i, (V, T) in enumerate(P): C2.append(V[T].mean(1)); pid.append(np.full(len(T), i)); o += len(V)
    C2 = np.concatenate(C2); pid = np.concatenate(pid)
    _, j = cKDTree(V2).query(Vs); shift = np.median(V2[j] - Vs, 0)
    d, k = cKDTree(C2 - shift).query(Vs[Fs[O[O >= 0]]].mean(1))
    print(f'  pieces: {len(P)}; source triangles off their twin by over 1e-4 units: {(d > 1e-4).sum()} (farthest {d.max():.1e})')
    lab = np.full(len(F), -1); lab[O >= 0] = np.where(d < 1e-4, pid[k], -1)          # (the infighter's 87 without a twin: as added)
    for _ in range(50):
        bad = np.nonzero(lab < 0)[0]
        if not len(bad): break
        vl = np.full(F.max() + 1, -1); ok = lab >= 0; vl[F[ok].ravel()] = np.repeat(lab[ok], 3); lab[bad] = vl[F[bad]].max(1)
    return lab
