"""Run with offline factory-startup Blender from the repository root."""
import sys
from pathlib import Path
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wildlife_overlap import crossings

# Two neighbours split at a UV seam and a third triangle cutting both.
points = [(0,0,0),(1,0,0),(0,1,0),(1,0,0),(0,1,0),(1,1,0),
          (.2,.2,-1),(.2,.2,1),(.9,.9,0)]
assert crossings(points, [(0,1,2),(3,4,5),(6,7,8)]) == {(0,2),(1,2)}

bpy.ops.import_scene.gltf(filepath=str(Path('tools/cougar-studio/Cougar.glb').resolve()))
for name in ('Body', 'Head'):
    mesh = bpy.data.objects[name].data
    points = [v.co.copy() for v in mesh.vertices]
    faces = [tuple(f.vertices) for f in mesh.polygons]
    rest = crossings(points, faces)
    print(name, 'rest pairs', sorted(rest)[:5], 'total', len(rest))
    if name == 'Head':
        # Perturb only the copied tip of one ear. Never write the asset.
        tip = {i for i, v in enumerate(points) if v.z > .75 and v.y > 0}
        for i in tip:
            points[i].z -= .085
        new = crossings(points, faces) - rest
        assert new and all(tip.intersection(faces[a] + faces[b]) for a, b in new)
        print('Ear vertices', len(tip), 'new pairs', len(new))
