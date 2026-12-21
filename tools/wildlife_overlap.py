"""Optional offline Blender diagnostic for one triangulated surface at a time."""
from mathutils.bvhtree import BVHTree


def crossings(points, triangles):
    """Return non-neighbour triangle index pairs. Use the same topology across poses."""
    # UV seams duplicate indices. Only treat exact coordinate matches as neighbours.
    corners = [frozenset(tuple(points[i]) for i in face) for face in triangles]
    if not corners or any(len(f) != 3 or len(c) != 3 for f, c in zip(triangles, corners)):
        raise ValueError("Expected nonempty triangles with distinct corners")
    tree = BVHTree.FromPolygons(points, triangles, all_triangles=True)
    return {tuple(sorted((a, b))) for a, b in tree.overlap(tree)
            if a != b and corners[a].isdisjoint(corners[b])}
