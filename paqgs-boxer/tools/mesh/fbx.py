"""Minimal binary FBX reader (node tree, arrays decoded with numpy) and the one mesh of a 3D source:
vertices, polygons, layers (UVs), the model's transform, materials, textures, connections."""
import struct, zlib, sys, numpy as np

def read(path):
    d = open(path, 'rb').read()
    assert d[:20] == b'Kaydara FBX Binary  ', d[:23]
    ver = struct.unpack_from('<I', d, 23)[0]; w = 8 if ver >= 7500 else 4; fmt = '<Q' if w == 8 else '<I'
    def node(o):
        end, nprop, plen = (struct.unpack_from(fmt, d, o + i * w)[0] for i in range(3)); o += 3 * w
        nl = d[o]; o += 1; name = d[o:o + nl].decode('latin1'); o += nl
        if end == 0: return None, o
        props = []; p = o
        for _ in range(nprop):
            t = chr(d[p]); p += 1
            if t in 'YCIFDL':
                f, n = {'Y': ('<h', 2), 'C': ('<?', 1), 'I': ('<i', 4), 'F': ('<f', 4), 'D': ('<d', 8), 'L': ('<q', 8)}[t]
                props.append(struct.unpack_from(f, d, p)[0]); p += n
            elif t in 'fdlib':
                n, enc, cl = struct.unpack_from('<III', d, p); p += 12
                raw = d[p:p + cl]; p += cl
                if enc: raw = zlib.decompress(raw)
                props.append(np.frombuffer(raw, {'f': '<f4', 'd': '<f8', 'l': '<i8', 'i': '<i4', 'b': '?'}[t], n))
            elif t in 'SR':
                n = struct.unpack_from('<I', d, p)[0]; p += 4
                props.append(d[p:p + n].decode('utf8', 'replace') if t == 'S' else d[p:p + n]); p += n
            else: raise ValueError(t)
        o += plen; kids = []
        while o < end:
            k, o = node(o)
            if k is not None: kids.append(k)
        return (name, props, kids), end
    o = 27; top = []
    while o < len(d) - 200:
        k, o2 = node(o)
        if k is None: break
        top.append(k); o = o2
    return ver, top

def find(nodes, name): return [n for n in nodes if n[0] == name]
def child(n, name):
    r = find(n[2], name); return r[0] if r else None

def load(path):
    ver, top = read(path); objs = [t for t in top if t[0] == 'Objects'][0]
    g = [o for o in objs[2] if o[0] == 'Geometry'][0]; m = [o for o in objs[2] if o[0] == 'Model'][0]
    V = child(g, 'Vertices')[1][0].reshape(-1, 3).astype(np.float64); idx = child(g, 'PolygonVertexIndex')[1][0].copy()
    ends = idx < 0; idx[ends] = -idx[ends] - 1
    sizes = np.diff(np.concatenate([[-1], np.nonzero(ends)[0]]))
    out = dict(V=V, idx=idx, sizes=sizes, layers={}, model={}, mats=[], tex=[])
    for k in g[2]:
        if k[0].startswith('LayerElement'):
            info = {c[0]: (c[1][0] if c[1] else None) for c in k[2]}
            out['layers'][k[0] + str(k[1][0])] = info
    for p in find(child(m, 'Properties70')[2], 'P'):
        if p[1][0].startswith('Lcl') or 'Rotation' in p[1][0] or 'Scaling' in p[1][0]: out['model'][p[1][0]] = p[1][4:]
    for o in objs[2]:
        if o[0] == 'Material': out['mats'].append((o[1][1], {p[1][0]: p[1][4:] for p in find(child(o, 'Properties70')[2], 'P')}))
        if o[0] == 'Texture': out['tex'].append((o[1][1], child(o, 'RelativeFilename')[1][0] if child(o, 'RelativeFilename') else None))
    out['conn'] = [c[1] for c in [t for t in top if t[0] == 'Connections'][0][2]]
    out['ids'] = {o[1][0]: (o[0], o[1][1]) for o in objs[2]}
    return out
