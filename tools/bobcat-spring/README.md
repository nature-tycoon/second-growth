# Spring • bobcat drinking study

Isolated Blender pose study for review before coat and game work. The prior
review and cached design views live in the sibling bobcat-legacy-efb9 packet.
Only the four design PNGs and existing performance limits carry forward.

Run spring.py in a dedicated fresh Blender Lab scene with NumPy. Set
SPRING_PYTHON to an external Python with scikit-image and NumPy for surface
extraction. Save the scene at frame 1 as Spring-v01.blend in the local bobcat
packet. The geometry uses metres, +X forward and Z up. Keep the startup
camera and use Workbench with an orthographic scale of 0.88 m, 520 by 390.
Back up and replay from the repo root.

```sh
d=tools/release-output/wildlife/pnw/bobcat
node tools/wildlife-workflow.mjs backup bobcat
tools/wildlife-blender.sh batch "$d/Spring-v01.blend" tools/wildlife-master.py Spring "$d/Spring-v01.ply"
tools/wildlife-blender.sh batch "$d/Spring-v01.blend" tools/bobcat-spring/review.py
```

The sole vertices stay anchored throughout the dip. Test both halves of
the cycle because intermediate interpolation can change head shape even if
the keyed poses are rigid. The clearance uses a flat water plane at zero.
