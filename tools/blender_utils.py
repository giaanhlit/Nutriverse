"""Shared Blender 5.3.0 headless asset creation & glTF export utilities for NutriVerse."""

import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector


def reset_scene():
    """Reset the Blender scene cleanly for a fresh export."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0


def make_material(
    name,
    color=(0.8, 0.8, 0.8, 1.0),
    roughness=0.5,
    metallic=0.0,
    emission=None,
    emission_strength=0.0,
    alpha=1.0,
    ior=1.45,
):
    """Create a PBR Principled BSDF material compatible with glTF 2.0 export."""
    if name in bpy.data.materials:
        bpy.data.materials.remove(bpy.data.materials[name], do_unlink=True)
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    rgba = (
        color[0],
        color[1],
        color[2],
        color[3] if len(color) > 3 else alpha,
    )
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["IOR"].default_value = ior
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (
            emission[0],
            emission[1],
            emission[2],
            1.0,
        )
    if emission_strength and "Emission Strength" in bsdf.inputs:
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 0.999:
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "OPAQUE"
    return mat


def make_empty(name, location=(0.0, 0.0, 0.0), rotation=(0.0, 0.0, 0.0), parent=None):
    """Create a hierarchy pivot Empty (used for articulated characters & animated props)."""
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.05
    obj.location = Vector(location)
    obj.rotation_euler = rotation
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def make_mesh_object(name, bm, mat=None, parent=None, location=(0.0, 0.0, 0.0), rotation=(0.0, 0.0, 0.0), smooth=True):
    """Finalize a BMesh, recalc normals, create Object, attach material & parent."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    if smooth and len(mesh.polygons) > 0:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.rotation_euler = rotation
    bpy.context.scene.collection.objects.link(obj)
    if mat is not None:
        obj.data.materials.append(mat)
    if parent is not None:
        obj.parent = parent
    return obj


def bevel_all_edges(bm, width=0.008, segments=2):
    """Apply clean chamfer/bevel to sharp box edges for soft toy-like silhouettes."""
    bmesh.ops.bevel(
        bm,
        geom=list(bm.edges),
        offset=width,
        offset_type="OFFSET",
        segments=segments,
        profile=0.5,
        affect="EDGES",
        clamp_overlap=True,
    )


def add_rounded_box(
    name,
    size=(0.1, 0.1, 0.1),
    bevel=0.01,
    segments=2,
    mat=None,
    parent=None,
    location=(0.0, 0.0, 0.0),
    rotation=(0.0, 0.0, 0.0),
):
    """Create a beveled stylized cartoon box centered at origin in local space."""
    bm = bmesh.new()
    sx, sy, sz = size
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0:
        safe_b = min(bevel, min(sx, sy, sz) * 0.42)
        bevel_all_edges(bm, width=safe_b, segments=segments)
    return make_mesh_object(name, bm, mat=mat, parent=parent, location=location, rotation=rotation, smooth=True)


def add_sphere(
    name,
    radius=0.1,
    scale=(1.0, 1.0, 1.0),
    u_segs=18,
    v_segs=12,
    mat=None,
    parent=None,
    location=(0.0, 0.0, 0.0),
    rotation=(0.0, 0.0, 0.0),
):
    """Create a sculpted UV sphere."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=radius)
    if scale != (1.0, 1.0, 1.0):
        bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return make_mesh_object(name, bm, mat=mat, parent=parent, location=location, rotation=rotation, smooth=True)


def add_capsule(
    name,
    radius=0.05,
    length=0.2,
    segs=14,
    rings=6,
    mat=None,
    parent=None,
    location=(0.0, 0.0, 0.0),
    rotation=(0.0, 0.0, 0.0),
    scale=(1.0, 1.0, 1.0),
):
    """Create a rounded Z-aligned capsule centered at origin."""
    bm = bmesh.new()
    half_len = max(0.001, length * 0.5)
    profile = []
    for i in range(rings + 1):
        a = -math.pi * 0.5 + (math.pi * 0.5) * (i / rings)
        profile.append((radius * math.cos(a), -half_len + radius * math.sin(a)))
    for i in range(rings + 1):
        a = (math.pi * 0.5) * (i / rings)
        profile.append((radius * math.cos(a), half_len + radius * math.sin(a)))

    prev_ring = None
    bottom_v = bm.verts.new((0.0, 0.0, profile[0][1]))
    top_v = bm.verts.new((0.0, 0.0, profile[-1][1]))
    rings_verts = []
    for r, z in profile[1:-1]:
        if r < 1e-5:
            continue
        ring = []
        for s in range(segs):
            theta = (2.0 * math.pi * s) / segs
            ring.append(bm.verts.new((r * math.cos(theta), r * math.sin(theta), z)))
        rings_verts.append(ring)

    if rings_verts:
        first_ring = rings_verts[0]
        for s in range(segs):
            bm.faces.new((bottom_v, first_ring[(s + 1) % segs], first_ring[s]))
        for idx in range(len(rings_verts) - 1):
            r0 = rings_verts[idx]
            r1 = rings_verts[idx + 1]
            for s in range(segs):
                sn = (s + 1) % segs
                bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
        last_ring = rings_verts[-1]
        for s in range(segs):
            bm.faces.new((last_ring[s], last_ring[(s + 1) % segs], top_v))

    if scale != (1.0, 1.0, 1.0):
        bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return make_mesh_object(name, bm, mat=mat, parent=parent, location=location, rotation=rotation, smooth=True)


def add_lathe(
    name,
    profile,
    segs=20,
    cap_bottom=True,
    cap_top=True,
    mat=None,
    parent=None,
    location=(0.0, 0.0, 0.0),
    rotation=(0.0, 0.0, 0.0),
    scale=(1.0, 1.0, 1.0),
    smooth=True,
):
    """Create a revolved mesh from [(radius, z), ...] points around Z axis."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        r_safe = max(0.0005, r)
        ring = []
        for s in range(segs):
            a = (2.0 * math.pi * s) / segs
            ring.append(bm.verts.new((r_safe * math.cos(a), r_safe * math.sin(a), z)))
        rings.append(ring)

    for i in range(len(rings) - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    if cap_bottom and rings:
        c_bot = bm.verts.new((0.0, 0.0, profile[0][1]))
        r0 = rings[0]
        for s in range(segs):
            bm.faces.new((c_bot, r0[(s + 1) % segs], r0[s]))
    if cap_top and rings:
        c_top = bm.verts.new((0.0, 0.0, profile[-1][1]))
        r_end = rings[-1]
        for s in range(segs):
            bm.faces.new((r_end[s], r_end[(s + 1) % segs], c_top))

    if scale != (1.0, 1.0, 1.0):
        bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return make_mesh_object(name, bm, mat=mat, parent=parent, location=location, rotation=rotation, smooth=smooth)


def add_cylinder(
    name,
    radius_bottom=0.05,
    radius_top=0.05,
    height=0.2,
    segs=16,
    bevel=0.0,
    mat=None,
    parent=None,
    location=(0.0, 0.0, 0.0),
    rotation=(0.0, 0.0, 0.0),
    smooth=True,
):
    """Create a centered Z cylinder/cone with optional end bevel."""
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=height,
    )
    if bevel > 0:
        cap_edges = [
            e for e in bm.edges
            if len(e.verts) == 2 and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4
        ]
        if cap_edges:
            bmesh.ops.bevel(
                bm,
                geom=cap_edges,
                offset=min(bevel, height * 0.25, min(radius_bottom, radius_top) * 0.35),
                offset_type="OFFSET",
                segments=2,
                affect="EDGES",
                clamp_overlap=True,
            )
    return make_mesh_object(name, bm, mat=mat, parent=parent, location=location, rotation=rotation, smooth=smooth)


def add_flat_label_quad(
    name,
    width,
    height,
    y_pos,
    z_center,
    face_front=True,
    curve_x=0.0,
    x_segs=10,
    y_segs=6,
    mat=None,
    parent=None,
):
    """
    Create a crisp UV-mapped label patch flush outside a container face.
    - In Blender, Front (-Y) maps to Three.js +Z!
    - Back (+Y) maps to Three.js -Z!
    UVs map u=0..1 left-to-right when viewing that face head-on, v=0..1 bottom-to-top.
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    grid = []
    for iy in range(y_segs + 1):
        v = iy / y_segs
        z = z_center + (v - 0.5) * height
        row = []
        for ix in range(x_segs + 1):
            u = ix / x_segs
            # u goes 0..1 left-to-right from viewer's perspective
            local_x = (u - 0.5) * width if face_front else (0.5 - u) * width
            # Subtle wrap around gentle convex fronts when curve_x > 0
            arch = curve_x * (1.0 - ((u - 0.5) * 2.0) ** 2)
            y = (-y_pos - arch) if face_front else (y_pos + arch)
            vert = bm.verts.new((local_x, y, z))
            row.append((vert, u, v))
        grid.append(row)

    for iy in range(y_segs):
        for ix in range(x_segs):
            v00, u00, w00 = grid[iy][ix]
            v10, u10, w10 = grid[iy][ix + 1]
            v11, u11, w11 = grid[iy + 1][ix + 1]
            v01, u01, w01 = grid[iy + 1][ix]
            # Order winding so outward normal faces -Y for front, +Y for back
            face = bm.faces.new((v00, v10, v11, v01))
            uvs = [(u00, w00), (u10, w10), (u11, w11), (u01, w01)]
            for loop, uv in zip(face.loops, uvs):
                loop[uv_layer].uv = uv

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if mat is not None:
        obj.data.materials.append(mat)
    if parent is not None:
        obj.parent = parent
    return obj


def add_curved_label_arc(
    name,
    radius_fn,
    height,
    z_center,
    arc_radians=math.radians(96),
    face_front=True,
    theta_segs=18,
    z_segs=6,
    mat=None,
    parent=None,
):
    """
    Create a cylindrical/contoured curved label patch conforming seamlessly to bottles/jars/cans.
    In Blender Z-up: -Y is Three.js +Z (front), +X is right.
    Angle 0 is straight at -Y: x = r * sin(a), y = -r * cos(a).
    For back (+Y): base angle is PI.
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    base_ang = 0.0 if face_front else math.pi

    grid = []
    for iz in range(z_segs + 1):
        v = iz / z_segs
        z = z_center + (v - 0.5) * height
        r = radius_fn(z) if callable(radius_fn) else float(radius_fn)
        row = []
        for it in range(theta_segs + 1):
            u = it / theta_segs
            a = base_ang + (u - 0.5) * arc_radians
            x = r * math.sin(a)
            y = -r * math.cos(a)
            vert = bm.verts.new((x, y, z))
            row.append((vert, u, v))
        grid.append(row)

    for iz in range(z_segs):
        for it in range(theta_segs):
            v00, u00, w00 = grid[iz][it]
            v10, u10, w10 = grid[iz][it + 1]
            v11, u11, w11 = grid[iz + 1][it + 1]
            v01, u01, w01 = grid[iz + 1][it]
            face = bm.faces.new((v00, v10, v11, v01))
            uvs = [(u00, w00), (u10, w10), (u11, w11), (u01, w01)]
            for loop, uv in zip(face.loops, uvs):
                loop[uv_layer].uv = uv

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if mat is not None:
        obj.data.materials.append(mat)
    if parent is not None:
        obj.parent = parent
    return obj


def ground_scene_to_z0():
    """Shift top-level scene roots so the overall minimum Z rests cleanly at z = 0."""
    bpy.context.view_layer.update()
    min_z = float("inf")
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            for corner in obj.bound_box:
                w = obj.matrix_world @ Vector(corner)
                if w.z < min_z:
                    min_z = w.z
    if math.isfinite(min_z) and abs(min_z) > 1e-5:
        for obj in bpy.context.scene.objects:
            if obj.parent is None:
                obj.location.z -= min_z
        bpy.context.view_layer.update()


def export_glb(filepath):
    """Export current Blender scene to a clean Y-up GLB with applied transforms/modifiers."""
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"EXPORTED: {filepath}")
