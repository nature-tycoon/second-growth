# Spring • bobcat face, coat and drinking study

An isolated Blender study. The four cached design views and performance caps
came from the previous packet, bobcat-legacy-efb9. The mesh, neutral-space
pigment and pose keys are authored here. Spring-v03 is the integrated bobcat.

Run spring.py in a fresh dedicated Blender Lab scene. Set SPRING_PYTHON to
an external Python with scikit-image and NumPy for surface extraction. Save
the packed scene on frame 1 in the bobcat packet with a fresh revision name.
The current saved revision is Spring-v03. Geometry uses metres, +X forward
and Z up. The colour attribute is Autumn. Use solid shading with vertex
colours. Keep the startup camera for offline replay.

Use a Python environment with NumPy, SciPy, Pillow, scikit-image, trimesh,
fast-simplification and xatlas. Run from the project root. For a new master,
adjust the revision in bake.py as well. Export only to an unused PLY name.

```sh
d=tools/release-output/wildlife/pnw/bobcat
node tools/wildlife-workflow.mjs backup bobcat
tools/wildlife-blender.sh batch "$d/Spring-v03.blend" tools/wildlife-master.py Spring "$d/Spring-v03.ply"
tools/wildlife-blender.sh batch "$d/Spring-v03.blend" tools/bobcat-spring/review.py
tools/wildlife-blender.sh batch "$d/Spring-v03.blend" tools/bobcat-spring/replay.py && python3 -B tools/bobcat-spring/bake.py
tools/wildlife-blender.sh batch "$d/Spring-v03.blend" tools/bobcat-spring/gallery.py
tools/wildlife-blender.sh batch "$d/Spring-v03.blend" tools/bobcat-spring/dip.py
python3 -B tools/bobcat-spring/board.py
```

The signed field is negative inside. Check outward winding and closed edges
after export and again at each reduction. Blender solid previews can hide
reversed winding. Use float32 points for both pigment samples so the spot
hash agrees. The three GLBs are static and Z up. gallery.py undoes the
importer's axis conversion for comparison. dip.py tests an offline transfer
of the master's motion onto the reduced meshes before splitting UV seams.
It checks all 61 frames against a flat water plane. The runtime checks are listed below.

The read-only replay compares all six rebuilt shapes to Spring-v03 and checks
61 evaluated poses against Spring-v03-drink.npy. To initialize a missing lock
only from the approved master, append `--lock` to the replay command. It refuses
to overwrite. DrinkDiagnostic.png is a disposable preview. For standalone
negative tests run `python3 -B tools/wildlife_drink_test.py` with NumPy.

## Game export

Cole approved Spring-v03 for the PNW bobcat. After baking, run the following
from the repo root with the external Python environment as the last argument.

```sh
tools/wildlife-blender.sh batch "$d/Spring-v03.blend" tools/bobcat-spring/replay.py && tools/wildlife-blender.sh batch "$d/Spring-v03.blend" tools/bobcat-spring/export.py /path/to/venv/bin/python
nice -n 15 node tools/bobcat-drink-browser-check.mjs
nice -n 15 node tools/ground-stride-browser-check.mjs
```

The game uses indexed arrays and WebP textures in assets/bobcat. The usual
mesh loads with the builder. The other two load on demand. Vertex pigment
covers texture loading. The shader reuses aExt and aExtN for half and full
dip offsets in body lengths, except on ear vertices which carry mood axes.
The face rotates rigidly about the authored pivot. Keep the shader and
neck-dip.js reach calculation in sync. The skull mask needs both height and
forward position because the front toes overlap the neck in profile.

The definition uses the bend trait to let the baked crouch own the body drop.
The shared feline crouch would lower it a second time. The normal nod still
handles feeding and stalking. Check the full dip with the Drink depth slider
in animal-closeup-review.html and the three-level shader readback above.
