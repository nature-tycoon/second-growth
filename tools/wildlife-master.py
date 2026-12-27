"""Export one visible, evaluated sculpt with tools/wildlife-blender.sh batch."""
import sys
from pathlib import Path

import bpy

name, target = sys.argv[sys.argv.index("--") + 1:]
path = Path(target).resolve()
if path.suffix.lower() != ".ply" or path.exists():
    raise ValueError("Choose a new .ply revision")
mesh = bpy.context.view_layer.objects.get(name)
if mesh is None or mesh.type != "MESH" or not mesh.visible_get():
    raise ValueError(f"Expected a visible mesh named {name}")
if bpy.context.mode != "OBJECT":
    bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.object.select_all(action="DESELECT")
mesh.select_set(True)
if bpy.context.selected_objects != [mesh]:
    raise RuntimeError("Could not isolate the master")
status = bpy.ops.wm.ply_export(
    filepath=str(path), export_selected_objects=True, apply_modifiers=True,
    export_triangulated_mesh=True, export_uv=False, forward_axis="Y", up_axis="Z",
)
if status != {"FINISHED"} or not path.is_file():
    raise RuntimeError("Master export failed")
print(f"{name} exported to {path}")
