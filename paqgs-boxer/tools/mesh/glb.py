"""Minimal .glb reader: the one mesh of a 3D source (positions, normals, UVs, triangles) and its textures, and what else
the file holds (nodes, skins, animations: none in the sources so far)."""
import json, struct, numpy as np, cv2

def read(path):
    d = open(path, 'rb').read(); magic, ver, ln = struct.unpack_from('<4sII', d, 0); assert magic == b'glTF', magic
    o = 12; chunks = []
    while o < ln:
        n, t = struct.unpack_from('<I4s', d, o); chunks.append(d[o + 8:o + 8 + n]); o += 8 + n
    return json.loads(chunks[0]), (chunks[1] if len(chunks) > 1 else b'')

def accessor(J, B, i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)[a['type']]
    dt = np.dtype({5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]); o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    st = v.get('byteStride', 0); item = dt.itemsize * n
    if st and st != item: raw = np.frombuffer(B, 'u1', a['count'] * st, o).reshape(-1, st)[:, :item].copy().view(dt)
    else: raw = np.frombuffer(B, dt, a['count'] * n, o)
    return raw.reshape(a['count'], n) if n > 1 else raw

def load(path):
    """V, N (glTF axes: x his left, y up, z ahead), UV (u, v from the image's top), F, and the images by the last word
    of their names (basecolor, normal, rm) as BGR arrays; `holds`: how many nodes, skins and animations the file has."""
    J, B = read(path); pr = J['meshes'][0]['primitives'][0]; A = pr['attributes']; img = {}
    for im in J.get('images', []):
        v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0)
        img[im.get('name', 'image').split('_')[-1]] = cv2.imdecode(np.frombuffer(B, np.uint8, v['byteLength'], o), cv2.IMREAD_COLOR)
    return dict(V=accessor(J, B, A['POSITION']).astype(np.float64), N=accessor(J, B, A['NORMAL']).astype(np.float64), UV=accessor(J, B, A['TEXCOORD_0']).astype(np.float64),
                F=accessor(J, B, pr['indices']).reshape(-1, 3).astype(np.int64), img=img,
                holds=dict(nodes=len(J.get('nodes', [])), meshes=len(J.get('meshes', [])), skins=len(J.get('skins', [])), animations=len(J.get('animations', []))))
