"""Prepare CC BY 4.0 handheld meshes for import-meshes.mjs. See MESHES.md."""
import hashlib
import json
from pathlib import Path
import sys

import fast_simplification
import numpy as np
import trimesh
from scipy.spatial import ConvexHull
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components


def groups(m):
    e = m.edges
    graph = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])),
                       shape=(len(m.vertices), len(m.vertices)))
    n, labels = connected_components(graph, directed=False)
    return n, labels[m.faces[:, 0]]


def prepare(name, sha):
    path = Path(sys.argv[1], 'controls-' + name + '.glb')
    assert hashlib.sha256(path.read_bytes()).hexdigest() == sha
    m = trimesh.load(path, process=False).to_geometry()
    if name != 'deck':
        n, raw = groups(m)
    m.merge_vertices(merge_tex=True, merge_norm=True)
    if name == 'lite':
        assert n == 255
        ids = raw
        parts = dict(shell=[0, 4], seats=[11, 15, 35, 36], screen=range(101, 106),
                     rs=range(106, 110), ls=range(139, 143), lb=[171, 172], rb=[178, 179],
                     south=range(201, 205), north=[205], west=range(206, 213),
                     east=range(213, 219), cross=range(219, 231), start=range(231, 241),
                     select=[241, 242, 243], home=[244, 245, 246], lt=range(247, 251),
                     rt=range(251, 255))
    elif name == 'oled':
        assert n == 1911
        m.vertices = m.vertices @ np.array([[.988288, -.12347983, -.08966108],
                                             [.15258768, .80716778, .57026101],
                                             [.00195475, -.57726329, .81655574]])
        n, ids = groups(m)
        assert n == 39
        ids[(raw >= 39) & (raw <= 52)] = 40
        ids[(raw >= 1852) & (raw <= 1857)] = 41
        parts = dict(leftside=[30,31], rightside=[3,4], seats=[16, 32], console=[21],
                     east=[5], rs=[6], west=[7], south=[8], home=[9], north=[10],
                     rb=[11], rt=[12], left=[23], right=[24], lb=[25], down=[26],
                     lt=[27], up=[28], ls=[29], start=[40], select=[41])
    else:
        n, ids = groups(m)
        assert n == 36
        parts = dict(screen=[0, 33], grips=[7, 8], shell=[9], pads=[5, 6],
                     rear=[11, 12, 13, 14], rs=[34, 15], ls=[35, 16], cross=[19],
                     right_ring=[17], left_ring=[18], west=[20], east=[21], north=[22],
                     south=[23], home=[26], menu=[24], start=[25], select=[27],
                     rb=[29], rt=[30], lb=[31], lt=[32])
    m.vertices -= m.bounds.mean(axis=0)
    m.vertices *= 3 / m.extents[0]
    output = []
    def emit(part, faces):
        vertices, indices = np.unique(faces, return_inverse=True)
        points = m.vertices[vertices].copy()
        triangles = indices.reshape(-1, 3).astype(np.int32)
        if name != 'deck' and part in ('shell', 'leftside', 'rightside', 'ls', 'rs', 'console'):
            # Keep the measured outer surface, excluding electronics and
            # internal cutouts visible through a decimated open shell.
            points = np.unique(np.round(points*2048)/2048, axis=0)
            hull = ConvexHull(points)
            triangles = hull.simplices.copy()
            flip = np.linalg.det(points[triangles] - points.mean(0)) < 0
            triangles[flip] = triangles[flip, ::-1]
            used, idx = np.unique(triangles, return_inverse=True)
            points = points[used]
            triangles = idx.reshape(-1, 3).astype(np.int32)
        budget = dict(leftside=480, rightside=480, shell=3400, grips=1000, console=850, seats=440, rear=260,
                      lt=240, rt=240, rs=340, ls=340).get(part, 132)
        if len(triangles) > budget:
            points, triangles = fast_simplification.simplify(points, triangles, target_count=budget)
        # X to the right, Y out of the face and Z toward the grips.
        points = points[:, [0, 2, 1]] * [1, 1, -1]
        pivot = []
        if part in ('lt', 'rt'):
            low, high = points.min(0), points.max(0)
            pivot = [points[:, 0].mean(), high[1], low[2], np.radians(18 if name == 'deck' else 8)]
        output.append([part, points.round(6).tolist(), triangles.flatten().tolist(), *pivot])
    for part, indices in parts.items():
        faces = m.faces[np.isin(ids, list(indices))]
        if part == 'cross':
            xy = m.vertices[faces].mean(1)[:, :2]
            x, y = (xy - (xy.min(0) + xy.max(0)) / 2).T
            direction = np.where(abs(x) > abs(y), np.where(x > 0, 'right', 'left'),
                                 np.where(y > 0, 'up', 'down'))
            for key in ('left', 'right', 'up', 'down'):
                emit(key, faces[direction == key])
        else:
            emit(part, faces)
    return output


print(json.dumps({
    'deck': prepare('deck', '52d266555febf2e11377deaa14afbd6da217310c8f1f56495d0584023ec35e45'),
    'switch-oled': prepare('oled', '232cb3b33873bcd2d38d6186545798826f4e388596f59d868b145e21a0da27de'),
    'switch-lite': prepare('lite', '9c19b7bcb1cf8a42225c20bfbfffbf08a940e94d52f647bd36d89019e461d634')
}))
