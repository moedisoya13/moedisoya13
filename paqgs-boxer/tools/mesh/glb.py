"""Minimal .glb reader: the mesh of a 3D source (positions, normals, UVs, triangles) and its textures, and what else
the file holds (nodes, skins, animations: none in the sources so far). A source cut into parts (one mesh per node,
the parts sharing one material) is read as one mesh, each part placed by its node's transform."""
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

def placed(J):
    """[(mesh index, 4x4 world matrix)] for every node that holds a mesh, through the scene's tree (parents first)."""
    def local(n):
        if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
        x, y, z, w = n.get('rotation', [0, 0, 0, 1]); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                                                                   [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                                                                   [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
        M = np.eye(4); M[:3, :3] = R * np.array(n.get('scale', [1, 1, 1]))[None]; M[:3, 3] = n.get('translation', [0, 0, 0]); return M
    nodes = J.get('nodes', []); out = []
    roots = J['scenes'][J.get('scene', 0)]['nodes'] if J.get('scenes') else [i for i in range(len(nodes)) if all(i not in n.get('children', []) for n in nodes)]
    def walk(i, P):
        M = P @ local(nodes[i])
        if 'mesh' in nodes[i]: out.append((nodes[i]['mesh'], M))
        for c in nodes[i].get('children', []): walk(c, M)
    for r in roots: walk(r, np.eye(4))
    return out or [(0, np.eye(4))]

def load(path):
    """V, N (glTF axes: x his left, y up, z ahead), UV (u, v from the image's top), F, and the images by the last word
    of their names (basecolor, normal, rm) as BGR arrays; `part`: each triangle's part (its place in the file's list of
    meshes as the scene holds them, 0 for a source in one piece); `holds`: how many nodes, meshes, skins and animations
    the file has."""
    J, B = read(path); img = {}
    for im in J.get('images', []):
        v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0)
        img[im.get('name', 'image').split('_')[-1]] = cv2.imdecode(np.frombuffer(B, np.uint8, v['byteLength'], o), cv2.IMREAD_COLOR)
    Vs, Ns, UVs, Fs, P = [], [], [], [], []; n = 0
    for k, (mi, M) in enumerate(placed(J)):
        for pr in J['meshes'][mi]['primitives']:
            A = pr['attributes']; V = accessor(J, B, A['POSITION']).astype(np.float64); N = accessor(J, B, A['NORMAL']).astype(np.float64)
            V = V @ M[:3, :3].T + M[:3, 3]; N = N @ np.linalg.inv(M[:3, :3]); N /= np.linalg.norm(N, axis=1, keepdims=True)
            F = accessor(J, B, pr['indices']).reshape(-1, 3).astype(np.int64)
            if np.linalg.det(M[:3, :3]) < 0: F = F[:, ::-1]
            Vs.append(V); Ns.append(N); UVs.append(accessor(J, B, A['TEXCOORD_0']).astype(np.float64)); Fs.append(F + n); P.append(np.full(len(F), k)); n += len(V)
    return dict(V=np.concatenate(Vs), N=np.concatenate(Ns), UV=np.concatenate(UVs), F=np.concatenate(Fs), part=np.concatenate(P), img=img,
                holds=dict(nodes=len(J.get('nodes', [])), meshes=len(J.get('meshes', [])), skins=len(J.get('skins', [])), animations=len(J.get('animations', []))))
