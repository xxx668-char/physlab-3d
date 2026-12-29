"""
Reproducible headless Blender Python (bpy) pipeline for PhysLab 3D precision apparatus GLB assets.
Run with Blender 4.x+:
    blender --background --python scripts/blender/export_lab_models.py

Outputs lightweight (<1.5 MB) PBR GLB meshes into `public/models/`:
- optical_carriage.glb
- lever_fulcrum.glb
- helmholtz_coil.glb
- prism_table.glb
- ac_generator_body.glb
"""

import math
import os
import bpy

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "models"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_mat(name, color, metallic=0.8, roughness=0.28):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def add_bevel(obj, width=0.02, segments=3):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
    )
    print(f"Exported {path}")


def build_optical_carriage():
    clear_scene()
    iron = make_pbr_mat("CastIron", (0.14, 0.18, 0.25), 0.45, 0.7)
    brass = make_pbr_mat("Brass", (0.83, 0.64, 0.29), 0.88, 0.24)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.18, 0))
    base = bpy.context.active_object
    base.scale = (0.4, 0.18, 0.58)
    add_bevel(base, 0.025, 3)
    base.data.materials.append(iron)

    bpy.ops.mesh.primitive_cylinder_add(radius=0.09, depth=0.22, location=(0.38, 0.18, 0.42), rotation=(math.pi / 2, 0, 0))
    knob = bpy.context.active_object
    knob.data.materials.append(brass)
    export_glb("optical_carriage.glb")


def build_lever_fulcrum():
    clear_scene()
    iron = make_pbr_mat("CastIron", (0.14, 0.18, 0.25), 0.45, 0.7)
    brass = make_pbr_mat("Brass", (0.83, 0.64, 0.29), 0.88, 0.24)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.14, 0))
    plinth = bpy.context.active_object
    plinth.scale = (1.8, 0.14, 1.0)
    add_bevel(plinth, 0.04, 3)
    plinth.data.materials.append(iron)

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.3, depth=2.1, location=(0, 1.35, 0))
    col = bpy.context.active_object
    col.data.materials.append(brass)
    export_glb("lever_fulcrum.glb")


def build_helmholtz_coil():
    clear_scene()
    copper = make_pbr_mat("Copper", (0.78, 0.43, 0.26), 0.9, 0.22)
    for y in (0.35, 5.25):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=4.4,
            minor_radius=0.24,
            major_segments=48,
            minor_segments=18,
            location=(0, y, 0),
            rotation=(math.pi / 2, 0, 0),
        )
        bpy.context.active_object.data.materials.append(copper)
    export_glb("helmholtz_coil.glb")


def build_prism_table():
    clear_scene()
    brass = make_pbr_mat("Brass", (0.83, 0.64, 0.29), 0.88, 0.24)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=1.9, depth=0.22, location=(0, 0.11, 0))
    disc = bpy.context.active_object
    add_bevel(disc, 0.02, 2)
    disc.data.materials.append(brass)
    export_glb("prism_table.glb")


def build_ac_generator_body():
    clear_scene()
    iron = make_pbr_mat("CastIron", (0.14, 0.18, 0.25), 0.45, 0.7)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.16, 0))
    base = bpy.context.active_object
    base.scale = (4.8, 0.16, 2.8)
    add_bevel(base, 0.03, 3)
    base.data.materials.append(iron)
    export_glb("ac_generator_body.glb")


if __name__ == "__main__":
    build_optical_carriage()
    build_lever_fulcrum()
    build_helmholtz_coil()
    build_prism_table()
    build_ac_generator_body()
