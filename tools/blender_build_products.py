"""Build 24 distinct stylized low-poly 3D packaging GLBs via Blender 5.3.0 for NutriVerse."""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_utils import (
    add_capsule,
    add_curved_label_arc,
    add_cylinder,
    add_flat_label_quad,
    add_lathe,
    add_rounded_box,
    add_sphere,
    bevel_all_edges,
    export_glb,
    ground_scene_to_z0,
    make_empty,
    make_material,
    make_mesh_object,
    reset_scene,
)

OUT_DIR = "/Users/giaanh/Documents/Nutriverse/assets/models/rebuild/products"


def std_mats(clear_body=False):
    m_body = make_material(
        "Mat_Body",
        (0.92, 0.94, 0.96),
        roughness=0.22 if clear_body else 0.56,
        metallic=0.03,
        alpha=0.62 if clear_body else 1.0,
    )
    m_cap = make_material("Mat_Cap", (0.20, 0.70, 0.50), roughness=0.38, metallic=0.06)
    m_acc = make_material("Mat_Accent", (1.0, 0.78, 0.25), roughness=0.48, metallic=0.05)
    m_clear = make_material("Mat_Clear", (0.94, 0.98, 1.0), roughness=0.14, metallic=0.0, alpha=0.45, ior=1.48)
    m_lf = make_material("Mat_LabelFront", (1.0, 1.0, 1.0), roughness=0.52)
    m_lb = make_material("Mat_LabelBack", (1.0, 1.0, 1.0), roughness=0.52)
    return m_body, m_cap, m_acc, m_clear, m_lf, m_lb


def add_carton_gable_mesh(name, w, d, body_h, gable_h, fin_h, bevel, mat, parent):
    """True beveled gable-top carton extruded & roof-pinched cleanly in BMesh."""
    bm = bmesh.new()
    hw, hd = w * 0.5, d * 0.5
    # Create bottom, shoulder, gable eaves, top fin vertices
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, body_h), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0.0, 0.0, body_h * 0.5), verts=bm.verts)
    bevel_all_edges(bm, width=bevel, segments=2)

    # Create roof prism + top fin separately in same bmesh
    rbm = bmesh.new()
    # Bottom ring at z = body_h - 0.002, ridge at z = body_h + gable_h, fin at +fin_h
    rw, rd = w * 0.495, d * 0.495
    v_fl = rbm.verts.new((-rw, -rd, body_h - 0.002))
    v_fr = rbm.verts.new((rw, -rd, body_h - 0.002))
    v_br = rbm.verts.new((rw, rd, body_h - 0.002))
    v_bl = rbm.verts.new((-rw, rd, body_h - 0.002))

    ridge_z = body_h + gable_h
    v_rl = rbm.verts.new((-rw, 0.0, ridge_z))
    v_rr = rbm.verts.new((rw, 0.0, ridge_z))

    rbm.faces.new((v_fl, v_fr, v_rr, v_rl))
    rbm.faces.new((v_br, v_bl, v_rl, v_rr))
    rbm.faces.new((v_bl, v_fl, v_rl))
    rbm.faces.new((v_fr, v_br, v_rr))
    rbm.faces.new((v_fl, v_bl, v_br, v_fr))

    # Top sealed fin strip
    fin_d = 0.008
    f_bm = bmesh.new()
    bmesh.ops.create_cube(f_bm, size=1.0)
    bmesh.ops.scale(f_bm, vec=(w * 0.99, fin_d, fin_h), verts=f_bm.verts)
    bmesh.ops.translate(f_bm, vec=(0.0, 0.0, ridge_z + fin_h * 0.45), verts=f_bm.verts)
    bevel_all_edges(f_bm, width=0.002, segments=1)

    for src in (rbm, f_bm):
        me = bpy.data.meshes.new("_tmp")
        src.to_mesh(me)
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        src.free()

    return make_mesh_object(name, bm, mat=mat, parent=parent, smooth=True)


def build_pack_gable_milk():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_GableMilk")
    add_carton_gable_mesh("Body_Carton", 0.095, 0.092, 0.165, 0.042, 0.016, 0.006, m_body, root)
    # Accent shoulder collar band + angled spout cap
    add_rounded_box("Accent_Band", (0.097, 0.094, 0.018), bevel=0.004, mat=m_acc, parent=root, location=(0.0, 0.0, 0.156))
    add_cylinder("Cap_SpoutNeck", 0.015, 0.014, 0.018, segs=16, mat=m_cap, parent=root, location=(0.022, -0.022, 0.186), rotation=(0.48, 0.0, 0.0))
    add_cylinder("Cap_Screw", 0.017, 0.017, 0.012, segs=16, bevel=0.003, mat=m_cap, parent=root, location=(0.022, -0.028, 0.197), rotation=(0.48, 0.0, 0.0))
    add_flat_label_quad("Label_Front", 0.084, 0.125, 0.0472, 0.082, face_front=True, mat=m_lf, parent=root)
    add_flat_label_quad("Label_Back", 0.084, 0.125, 0.0472, 0.082, face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_gable_milk.glb"))


def build_pack_brick_tetra():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_BrickTetra")
    add_rounded_box("Body_Brick", (0.092, 0.068, 0.175), bevel=0.007, mat=m_body, parent=root, location=(0.0, 0.0, 0.0875))
    # Folded tetra top ears
    for sx in (-0.048, 0.048):
        add_rounded_box(f"Body_Ear_{sx:.2f}", (0.018, 0.032, 0.012), bevel=0.003, mat=m_acc, parent=root, location=(sx, 0.0, 0.168), rotation=(0.0, sx * 6.5, 0.0))
    add_rounded_box("Accent_TopTrim", (0.094, 0.070, 0.016), bevel=0.004, mat=m_acc, parent=root, location=(0.0, 0.0, 0.165))
    add_cylinder("Cap_Flip", 0.015, 0.014, 0.016, segs=16, bevel=0.003, mat=m_cap, parent=root, location=(0.020, -0.008, 0.182))
    add_flat_label_quad("Label_Front", 0.082, 0.132, 0.0354, 0.086, face_front=True, mat=m_lf, parent=root)
    add_flat_label_quad("Label_Back", 0.082, 0.132, 0.0354, 0.086, face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_brick_tetra.glb"))


def build_pack_straw_pouch():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_StrawPack")
    add_rounded_box("Body_Box", (0.076, 0.052, 0.138), bevel=0.006, mat=m_body, parent=root, location=(0.0, 0.0, 0.069))
    add_cylinder("Body_FoilHole", 0.008, 0.008, 0.004, segs=12, mat=m_acc, parent=root, location=(0.018, -0.010, 0.139))
    # Cute bent drinking straw on right edge
    add_capsule("Cap_StrawVert", radius=0.0045, length=0.105, mat=m_cap, parent=root, location=(0.042, 0.0, 0.078))
    add_capsule("Cap_StrawTip", radius=0.0045, length=0.036, mat=m_cap, parent=root, location=(0.042, -0.012, 0.138), rotation=(0.85, 0.0, 0.0))
    add_flat_label_quad("Label_Front", 0.066, 0.108, 0.0274, 0.069, face_front=True, mat=m_lf, parent=root)
    add_flat_label_quad("Label_Back", 0.066, 0.108, 0.0274, 0.069, face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_straw_pouch.glb"))


def build_pack_tall_milk_bottle():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_TallMilk")
    prof = [
        (0.034, 0.0),
        (0.043, 0.014),
        (0.044, 0.125),
        (0.038, 0.155),
        (0.023, 0.185),
        (0.023, 0.212),
        (0.027, 0.218),
    ]
    add_lathe("Body_MilkBottle", prof, segs=22, mat=m_body, parent=root)
    add_cylinder("Accent_NeckBand", 0.025, 0.025, 0.014, segs=22, bevel=0.003, mat=m_acc, parent=root, location=(0.0, 0.0, 0.194))
    add_cylinder("Cap_FoilCap", 0.027, 0.025, 0.020, segs=20, bevel=0.004, mat=m_cap, parent=root, location=(0.0, 0.0, 0.226))
    add_curved_label_arc("Label_Front", 0.0458, 0.098, 0.072, arc_radians=math.radians(102), face_front=True, mat=m_lf, parent=root)
    add_curved_label_arc("Label_Back", 0.0458, 0.098, 0.072, arc_radians=math.radians(102), face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_tall_milk_bottle.glb"))


def build_pack_yogurt_cup():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_YogurtCup")
    prof = [
        (0.032, 0.0),
        (0.038, 0.015),
        (0.045, 0.088),
        (0.050, 0.098),
        (0.047, 0.104),
    ]
    add_lathe("Body_Cup", prof, segs=22, mat=m_body, parent=root)
    # Crimped foil lid + peel pull-tab
    add_cylinder("Cap_FoilLid", 0.050, 0.050, 0.006, segs=22, bevel=0.002, mat=m_cap, parent=root, location=(0.0, 0.0, 0.106))
    add_rounded_box("Cap_PullTab", (0.022, 0.024, 0.004), bevel=0.001, mat=m_acc, parent=root, location=(0.046, 0.0, 0.109), rotation=(0.0, 0.18, 0.0))
    # Mini pastel tasting spoon tucked neatly beside cup rim
    add_capsule("Accent_SpoonStem", radius=0.004, length=0.075, mat=m_acc, parent=root, location=(-0.052, 0.0, 0.055))
    add_sphere("Accent_SpoonHead", radius=0.010, scale=(0.8, 0.45, 1.3), mat=m_acc, parent=root, location=(-0.052, 0.0, 0.098))
    add_curved_label_arc(
        "Label_Front",
        lambda z: 0.038 + ((z - 0.015) / 0.073) * 0.007 + 0.0018,
        0.062,
        0.052,
        arc_radians=math.radians(108),
        face_front=True,
        mat=m_lf,
        parent=root,
    )
    add_curved_label_arc(
        "Label_Back",
        lambda z: 0.038 + ((z - 0.015) / 0.073) * 0.007 + 0.0018,
        0.062,
        0.052,
        arc_radians=math.radians(108),
        face_front=False,
        mat=m_lb,
        parent=root,
    )
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_yogurt_cup.glb"))


def build_pack_yogurt_drink_bottle():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_YogurtDrink")
    prof = [
        (0.030, 0.0),
        (0.036, 0.016),
        (0.036, 0.058),
        (0.029, 0.078),  # ergonomic pinched waist
        (0.035, 0.104),
        (0.026, 0.125),
        (0.024, 0.140),
    ]
    add_lathe("Body_Probiotic", prof, segs=22, mat=m_body, parent=root)
    add_cylinder("Cap_Domed", 0.027, 0.025, 0.024, segs=20, bevel=0.006, mat=m_cap, parent=root, location=(0.0, 0.0, 0.148))
    add_curved_label_arc("Label_Front", 0.0378, 0.048, 0.037, arc_radians=math.radians(106), face_front=True, mat=m_lf, parent=root)
    add_curved_label_arc("Label_Back", 0.0378, 0.048, 0.037, arc_radians=math.radians(106), face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_yogurt_drink_bottle.glb"))


def build_pack_yogurt_round_pot():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_YogurtPot")
    prof = [
        (0.038, 0.0),
        (0.054, 0.018),
        (0.057, 0.048),
        (0.053, 0.078),
        (0.048, 0.092),
    ]
    add_lathe("Body_RoundPot", prof, segs=24, mat=m_body, parent=root)
    add_cylinder("Accent_RimBand", 0.054, 0.054, 0.012, segs=24, bevel=0.003, mat=m_acc, parent=root, location=(0.0, 0.0, 0.088))
    add_cylinder("Cap_DomeLid", 0.051, 0.044, 0.018, segs=24, bevel=0.006, mat=m_cap, parent=root, location=(0.0, 0.0, 0.102))
    add_curved_label_arc("Label_Front", 0.0586, 0.046, 0.046, arc_radians=math.radians(100), face_front=True, mat=m_lf, parent=root)
    add_curved_label_arc("Label_Back", 0.0586, 0.046, 0.046, arc_radians=math.radians(100), face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_yogurt_round_pot.glb"))


def build_pack_yogurt_jar():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats(clear_body=False)
    root = make_empty("Root_YogurtJar")
    prof = [
        (0.038, 0.0),
        (0.044, 0.012),
        (0.045, 0.092),
        (0.036, 0.112),
        (0.034, 0.128),
    ]
    # 10-sided faceted glass dessert jar!
    add_lathe("Body_GlassJar", prof, segs=12, mat=m_body, parent=root, smooth=False)
    add_cylinder("Accent_NeckRibbon", 0.039, 0.039, 0.014, segs=16, bevel=0.003, mat=m_acc, parent=root, location=(0.0, 0.0, 0.114))
    add_cylinder("Cap_TwistLid", 0.039, 0.039, 0.018, segs=16, bevel=0.004, mat=m_cap, parent=root, location=(0.0, 0.0, 0.136))
    add_curved_label_arc("Label_Front", 0.0468, 0.068, 0.052, arc_radians=math.radians(96), face_front=True, mat=m_lf, parent=root)
    add_curved_label_arc("Label_Back", 0.0468, 0.068, 0.052, arc_radians=math.radians(96), face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_yogurt_jar.glb"))


def build_pack_cheese_tray():
    reset_scene()
    m_body, m_cap, m_acc, m_clear, m_lf, m_lb = std_mats()
    root = make_empty("Root_CheeseTray")
    # Flat square pouch with ruffled top seal & cheese slices visible along right peek
    add_rounded_box("Body_Pouch", (0.125, 0.034, 0.125), bevel=0.006, mat=m_body, parent=root, location=(0.0, 0.0, 0.0625))
    add_rounded_box("Cap_TopZipTrack", (0.128, 0.014, 0.016), bevel=0.003, mat=m_cap, parent=root, location=(0.0, 0.0, 0.126))
    for i in range(4):
        add_rounded_box(
            f"Accent_CheeseSlice_{i}",
            (0.038, 0.005, 0.082),
            bevel=0.001,
            mat=m_acc,
            parent=root,
            location=(0.052, -0.011 + i * 0.007, 0.058),
            rotation=(0.0, 0.0, 0.08 * (i - 1.5)),
        )
    add_flat_label_quad("Label_Front", 0.106, 0.098, 0.0185, 0.060, face_front=True, mat=m_lf, parent=root)
    add_flat_label_quad("Label_Back", 0.106, 0.098, 0.0185, 0.060, face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_cheese_tray.glb"))


def build_pack_tall_snack_box():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_TallSnackBox")
    add_rounded_box("Body_Carton", (0.116, 0.056, 0.168), bevel=0.006, mat=m_body, parent=root, location=(0.0, 0.0, 0.084))
    add_rounded_box("Cap_FlipTop", (0.118, 0.058, 0.022), bevel=0.004, mat=m_cap, parent=root, location=(0.0, 0.0, 0.160))
    add_rounded_box("Accent_BaseTrim", (0.118, 0.058, 0.016), bevel=0.004, mat=m_acc, parent=root, location=(0.0, 0.0, 0.010))
    add_flat_label_quad("Label_Front", 0.102, 0.126, 0.0298, 0.084, face_front=True, mat=m_lf, parent=root)
    add_flat_label_quad("Label_Back", 0.102, 0.126, 0.0298, 0.084, face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_tall_snack_box.glb"))


def build_pack_coconut_bottle():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_CoconutBottle")
    prof = [
        (0.036, 0.0),
        (0.050, 0.022),
        (0.052, 0.088),
        (0.044, 0.124),
        (0.026, 0.146),
        (0.025, 0.166),
    ]
    add_lathe("Body_Coco", prof, segs=22, mat=m_body, parent=root)
    add_cylinder("Accent_NeckRing", 0.028, 0.028, 0.010, segs=20, mat=m_acc, parent=root, location=(0.0, 0.0, 0.148))
    add_cylinder("Cap_Coco", 0.028, 0.026, 0.022, segs=18, bevel=0.005, mat=m_cap, parent=root, location=(0.0, 0.0, 0.174))
    # Cute tropical leaf crest on cap
    add_sphere("Cap_LeafAccent", radius=0.018, scale=(1.4, 0.5, 0.35), mat=m_acc, parent=root, location=(0.016, 0.0, 0.186), rotation=(0.0, -0.35, 0.2))
    add_curved_label_arc("Label_Front", 0.0536, 0.068, 0.056, arc_radians=math.radians(96), face_front=True, mat=m_lf, parent=root)
    add_curved_label_arc("Label_Back", 0.0536, 0.068, 0.056, arc_radians=math.radians(96), face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_coconut_bottle.glb"))


def build_pack_fluted_juice_bottle():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_FlutedBottle")
    prof = [
        (0.035, 0.0),
        (0.043, 0.018),
        (0.044, 0.072),
        (0.036, 0.112),
        (0.041, 0.140),
        (0.022, 0.172),
        (0.021, 0.195),
    ]
    add_lathe("Body_Fluted", prof, segs=20, mat=m_body, parent=root)
    add_cylinder("Accent_Collar", 0.024, 0.024, 0.010, segs=18, mat=m_acc, parent=root, location=(0.0, 0.0, 0.178))
    add_cylinder("Cap_Ribbed", 0.024, 0.022, 0.020, segs=18, bevel=0.004, mat=m_cap, parent=root, location=(0.0, 0.0, 0.204))
    add_curved_label_arc("Label_Front", 0.0454, 0.064, 0.050, arc_radians=math.radians(98), face_front=True, mat=m_lf, parent=root)
    add_curved_label_arc("Label_Back", 0.0454, 0.064, 0.050, arc_radians=math.radians(98), face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_fluted_juice_bottle.glb"))


def build_pack_soda_can():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    silver = make_material("Mat_Silver", (0.88, 0.90, 0.93), roughness=0.22, metallic=0.78)
    root = make_empty("Root_SodaCan")
    prof = [
        (0.028, 0.0),
        (0.035, 0.010),
        (0.036, 0.116),
        (0.031, 0.128),
        (0.032, 0.132),
    ]
    add_lathe("Body_Can", prof, segs=24, mat=m_body, parent=root)
    # Recessed metallic lid + 3D pull-tab
    add_cylinder("Accent_CanTopRim", 0.032, 0.030, 0.008, segs=24, bevel=0.002, mat=silver, parent=root, location=(0.0, 0.0, 0.133))
    add_rounded_box("Cap_PullTab", (0.014, 0.024, 0.004), bevel=0.001, mat=silver, parent=root, location=(0.0, -0.005, 0.138), rotation=(0.12, 0.0, 0.0))
    add_curved_label_arc("Label_Front", 0.0376, 0.094, 0.063, arc_radians=math.radians(104), face_front=True, mat=m_lf, parent=root)
    add_curved_label_arc("Label_Back", 0.0376, 0.094, 0.063, arc_radians=math.radians(104), face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_soda_can.glb"))


def build_pack_carafe_juice():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_Carafe")
    add_rounded_box("Body_Carafe", (0.098, 0.072, 0.162), bevel=0.016, segments=3, mat=m_body, parent=root, location=(0.0, 0.0, 0.081))
    add_cylinder("Body_Neck", 0.026, 0.025, 0.028, segs=18, mat=m_body, parent=root, location=(0.0, 0.0, 0.168))
    add_cylinder("Accent_GripBand", 0.028, 0.028, 0.010, segs=18, mat=m_acc, parent=root, location=(0.0, 0.0, 0.164))
    add_cylinder("Cap_SportCap", 0.029, 0.024, 0.024, segs=18, bevel=0.005, mat=m_cap, parent=root, location=(0.0, 0.0, 0.188))
    add_flat_label_quad("Label_Front", 0.078, 0.112, 0.0376, 0.082, face_front=True, mat=m_lf, parent=root)
    add_flat_label_quad("Label_Back", 0.078, 0.112, 0.0376, 0.082, face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_carafe_juice.glb"))


def build_pack_pet_water():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats(clear_body=True)
    root = make_empty("Root_PetWater")
    prof = [
        (0.031, 0.0),
        (0.036, 0.014),
        (0.036, 0.056),
        (0.033, 0.064),
        (0.036, 0.072),
        (0.036, 0.130),
        (0.031, 0.146),
        (0.019, 0.175),
        (0.019, 0.194),
    ]
    add_lathe("Body_PET", prof, segs=22, mat=m_body, parent=root)
    add_cylinder("Accent_Ring", 0.022, 0.022, 0.008, segs=18, mat=m_acc, parent=root, location=(0.0, 0.0, 0.184))
    add_cylinder("Cap_WaterBlue", 0.022, 0.021, 0.018, segs=18, bevel=0.004, mat=m_cap, parent=root, location=(0.0, 0.0, 0.200))
    add_curved_label_arc("Label_Front", 0.0376, 0.062, 0.100, arc_radians=math.radians(104), face_front=True, mat=m_lf, parent=root)
    add_curved_label_arc("Label_Back", 0.0376, 0.062, 0.100, arc_radians=math.radians(104), face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_pet_water.glb"))


def build_pack_citrus_bottle():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_CitrusBottle")
    prof = [
        (0.034, 0.0),
        (0.044, 0.016),
        (0.046, 0.095),
        (0.041, 0.135),
        (0.024, 0.165),
        (0.024, 0.184),
    ]
    add_lathe("Body_Citrus", prof, segs=22, mat=m_body, parent=root)
    add_cylinder("Accent_WaistBand", 0.047, 0.047, 0.010, segs=22, mat=m_acc, parent=root, location=(0.0, 0.0, 0.022))
    add_cylinder("Cap_CitrusDome", 0.027, 0.023, 0.022, segs=18, bevel=0.006, mat=m_cap, parent=root, location=(0.0, 0.0, 0.194))
    add_curved_label_arc("Label_Front", 0.0474, 0.072, 0.068, arc_radians=math.radians(96), face_front=True, mat=m_lf, parent=root)
    add_curved_label_arc("Label_Back", 0.0474, 0.072, 0.068, arc_radians=math.radians(96), face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_citrus_bottle.glb"))


def build_pack_hex_honey_bottle():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_HexHoney")
    # Crisp 6-sided honeycomb prism rotated flat front!
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=6,
        radius1=0.046,
        radius2=0.046,
        depth=0.145,
    )
    bevel_all_edges(bm, width=0.004, segments=2)
    make_mesh_object("Body_Hex", bm, mat=m_body, parent=root, location=(0.0, 0.0, 0.0725), rotation=(0.0, 0.0, math.pi / 6), smooth=False)
    add_cylinder("Body_Shoulder", 0.036, 0.022, 0.028, segs=12, bevel=0.003, mat=m_body, parent=root, location=(0.0, 0.0, 0.155))
    add_cylinder("Accent_HoneyCollar", 0.025, 0.025, 0.010, segs=12, mat=m_acc, parent=root, location=(0.0, 0.0, 0.168))
    add_cylinder("Cap_HexCap", 0.026, 0.024, 0.022, segs=6, bevel=0.003, mat=m_cap, parent=root, location=(0.0, 0.0, 0.184), rotation=(0.0, 0.0, math.pi / 6), smooth=False)
    # Flat hex front sits at r * cos(30deg) = 0.046 * 0.866 = 0.0398m
    add_flat_label_quad("Label_Front", 0.043, 0.108, 0.0412, 0.072, face_front=True, mat=m_lf, parent=root)
    add_flat_label_quad("Label_Back", 0.043, 0.108, 0.0412, 0.072, face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_hex_honey_bottle.glb"))


def build_pack_watermelon_jug():
    """Chubby watermelon juice carafe with arched side handle, smooth flat label face & green stem-cap."""
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_WatermelonJug")
    # Squircle chubby jug with flat front & back so "Nước dưa hấu" + watermelon slice never distorts!
    add_rounded_box("Body_Jug", (0.108, 0.078, 0.146), bevel=0.016, segments=3, mat=m_body, parent=root, location=(0.0, 0.0, 0.073))
    # Cute arched side handle on +X
    add_capsule("Accent_HandleVert", radius=0.009, length=0.068, mat=m_acc, parent=root, location=(0.066, 0.0, 0.088))
    add_capsule("Accent_HandleTop", radius=0.0085, length=0.026, mat=m_acc, parent=root, location=(0.054, 0.0, 0.120), rotation=(0.0, math.pi / 2, 0.0))
    add_capsule("Accent_HandleBot", radius=0.0085, length=0.026, mat=m_acc, parent=root, location=(0.054, 0.0, 0.056), rotation=(0.0, math.pi / 2, 0.0))
    # Rind green shoulder collar + stem cap
    add_cylinder("Body_Neck", 0.026, 0.024, 0.022, segs=20, mat=m_acc, parent=root, location=(0.0, 0.0, 0.152))
    add_cylinder("Cap_GreenStem", 0.028, 0.026, 0.022, segs=20, bevel=0.005, mat=m_cap, parent=root, location=(0.0, 0.0, 0.172))
    add_capsule("Cap_CurlyTendril", radius=0.005, length=0.022, mat=m_cap, parent=root, location=(0.010, 0.0, 0.188), rotation=(0.0, 0.45, 0.0))
    # Large crisp front & back label quads flush on the flat squircle cheeks (y = +-0.0406)
    add_flat_label_quad("Label_Front", 0.088, 0.108, 0.0406, 0.073, face_front=True, mat=m_lf, parent=root)
    add_flat_label_quad("Label_Back", 0.088, 0.108, 0.0406, 0.073, face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_watermelon_jug.glb"))


def build_pack_square_tea_bottle():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_SquareTea")
    add_rounded_box("Body_Square", (0.078, 0.078, 0.156), bevel=0.011, segments=2, mat=m_body, parent=root, location=(0.0, 0.0, 0.078))
    add_cylinder("Body_Shoulder", 0.035, 0.021, 0.026, segs=18, mat=m_body, parent=root, location=(0.0, 0.0, 0.165))
    add_cylinder("Accent_Ring", 0.024, 0.024, 0.009, segs=18, mat=m_acc, parent=root, location=(0.0, 0.0, 0.176))
    add_cylinder("Cap_SquareTea", 0.024, 0.023, 0.020, segs=18, bevel=0.004, mat=m_cap, parent=root, location=(0.0, 0.0, 0.190))
    add_flat_label_quad("Label_Front", 0.064, 0.114, 0.0406, 0.078, face_front=True, mat=m_lf, parent=root)
    add_flat_label_quad("Label_Back", 0.064, 0.114, 0.0406, 0.078, face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_square_tea_bottle.glb"))


def build_pack_pear_bottle():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_PearBottle")
    prof = [
        (0.032, 0.0),
        (0.047, 0.024),
        (0.048, 0.062),
        (0.036, 0.114),
        (0.024, 0.148),
        (0.022, 0.170),
    ]
    add_lathe("Body_Pear", prof, segs=22, mat=m_body, parent=root)
    add_cylinder("Accent_Band", 0.025, 0.025, 0.010, segs=20, mat=m_acc, parent=root, location=(0.0, 0.0, 0.156))
    add_cylinder("Cap_Pear", 0.025, 0.022, 0.020, segs=18, bevel=0.005, mat=m_cap, parent=root, location=(0.0, 0.0, 0.180))
    add_curved_label_arc("Label_Front", 0.0496, 0.056, 0.048, arc_radians=math.radians(96), face_front=True, mat=m_lf, parent=root)
    add_curved_label_arc("Label_Back", 0.0496, 0.056, 0.048, arc_radians=math.radians(96), face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_pear_bottle.glb"))


def build_pack_bakery_bag():
    reset_scene()
    m_body, m_cap, m_acc, m_clear, m_lf, m_lb = std_mats()
    root = make_empty("Root_BakeryBag")
    # Sculpted golden loaf inside + clear outer wrap + top gathered bag + twist clip!
    add_rounded_box("Body_LoafInside", (0.145, 0.088, 0.072), bevel=0.020, segments=3, mat=m_body, parent=root, location=(0.0, 0.0, 0.040))
    add_rounded_box("Accent_LoafTopCrust", (0.136, 0.082, 0.030), bevel=0.014, mat=m_acc, parent=root, location=(0.0, 0.0, 0.076))
    add_rounded_box("Clear_BagSleeve", (0.156, 0.098, 0.106), bevel=0.014, mat=m_clear, parent=root, location=(0.0, 0.0, 0.054))
    # Twist neck & ribbon clip at top
    add_cylinder("Cap_ClipBand", 0.024, 0.028, 0.012, segs=14, mat=m_cap, parent=root, location=(0.0, 0.0, 0.112))
    add_cylinder("Clear_BagPuff", 0.018, 0.036, 0.024, segs=14, mat=m_clear, parent=root, location=(0.0, 0.0, 0.128))
    add_flat_label_quad("Label_Front", 0.122, 0.072, 0.0508, 0.052, face_front=True, mat=m_lf, parent=root)
    add_flat_label_quad("Label_Back", 0.122, 0.072, 0.0508, 0.052, face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_bakery_bag.glb"))


def build_pack_granola_bar():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_GranolaBar")
    add_rounded_box("Body_Wrapper", (0.148, 0.044, 0.068), bevel=0.012, segments=3, mat=m_body, parent=root, location=(0.0, 0.0, 0.036))
    # Crimped left & right wing seals
    for side in (-1, 1):
        add_rounded_box(f"Cap_Wing_{'L' if side < 0 else 'R'}", (0.018, 0.012, 0.066), bevel=0.002, mat=m_cap, parent=root, location=(side * 0.080, 0.0, 0.036))
    add_rounded_box("Accent_CenterStripe", (0.130, 0.046, 0.012), bevel=0.003, mat=m_acc, parent=root, location=(0.0, 0.0, 0.062))
    add_flat_label_quad("Label_Front", 0.118, 0.054, 0.0238, 0.036, face_front=True, mat=m_lf, parent=root)
    add_flat_label_quad("Label_Back", 0.118, 0.054, 0.0238, 0.036, face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_granola_bar.glb"))


def build_pack_fruit_clamshell():
    reset_scene()
    m_body, m_cap, m_acc, m_clear, m_lf, m_lb = std_mats()
    root = make_empty("Root_FruitClamshell")
    # Tapered clear tub + dome lid + visible apple wedges inside!
    add_cylinder("Body_TubBase", 0.048, 0.058, 0.052, segs=22, bevel=0.005, mat=m_clear, parent=root, location=(0.0, 0.0, 0.026))
    add_cylinder("Clear_DomeRim", 0.060, 0.060, 0.010, segs=22, bevel=0.002, mat=m_clear, parent=root, location=(0.0, 0.0, 0.054))
    add_sphere("Clear_DomeTop", radius=0.056, scale=(1.0, 1.0, 0.42), mat=m_clear, parent=root, location=(0.0, 0.0, 0.058))
    # Stylized apple wedges inside (Mat_Cap = crisp red skin, Mat_Accent = pale apple flesh)
    for i in range(5):
        a = (i / 5.0) * math.pi * 2
        add_rounded_box(
            f"Cap_Slice_{i}",
            (0.026, 0.016, 0.036),
            bevel=0.005,
            mat=m_cap if i % 2 == 0 else m_acc,
            parent=root,
            location=(math.cos(a) * 0.024, math.sin(a) * 0.024, 0.032),
            rotation=(0.25, 0.15, a),
        )
    add_curved_label_arc("Label_Front", 0.0575, 0.040, 0.030, arc_radians=math.radians(96), face_front=True, mat=m_lf, parent=root)
    add_curved_label_arc("Label_Back", 0.0575, 0.040, 0.030, arc_radians=math.radians(96), face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_fruit_clamshell.glb"))


def build_pack_zip_pouch():
    reset_scene()
    m_body, m_cap, m_acc, _, m_lf, m_lb = std_mats()
    root = make_empty("Root_ZipPouch")
    # Tapered stand-up gusset pouch (wider bottom, slim top header with zip line)
    bm = bmesh.new()
    # Bottom (w=0.114, d=0.058), top header (w=0.106, d=0.016)
    z0, z1, z2 = 0.0, 0.125, 0.155
    ring0 = [
        bm.verts.new((-0.057, -0.029, z0)),
        bm.verts.new((0.057, -0.029, z0)),
        bm.verts.new((0.057, 0.029, z0)),
        bm.verts.new((-0.057, 0.029, z0)),
    ]
    ring1 = [
        bm.verts.new((-0.055, -0.018, z1)),
        bm.verts.new((0.055, -0.018, z1)),
        bm.verts.new((0.055, 0.018, z1)),
        bm.verts.new((-0.055, 0.018, z1)),
    ]
    ring2 = [
        bm.verts.new((-0.053, -0.008, z2)),
        bm.verts.new((0.053, -0.008, z2)),
        bm.verts.new((0.053, 0.008, z2)),
        bm.verts.new((-0.053, 0.008, z2)),
    ]
    for rA, rB in ((ring0, ring1), (ring1, ring2)):
        for i in range(4):
            inext = (i + 1) % 4
            bm.faces.new((rA[i], rA[inext], rB[inext], rB[i]))
    bm.faces.new(tuple(reversed(ring0)))
    bm.faces.new(tuple(ring2))
    bevel_all_edges(bm, width=0.005, segments=2)
    make_mesh_object("Body_Pouch", bm, mat=m_body, parent=root, smooth=True)

    # Zip-lock seal ridge + accent bottom seam
    add_rounded_box("Cap_ZipTrack", (0.108, 0.020, 0.009), bevel=0.003, mat=m_cap, parent=root, location=(0.0, 0.0, 0.132))
    add_rounded_box("Accent_BaseTrim", (0.116, 0.060, 0.012), bevel=0.004, mat=m_acc, parent=root, location=(0.0, 0.0, 0.008))
    add_flat_label_quad("Label_Front", 0.092, 0.098, 0.0272, 0.068, face_front=True, mat=m_lf, parent=root)
    add_flat_label_quad("Label_Back", 0.092, 0.098, 0.0272, 0.068, face_front=False, mat=m_lb, parent=root)
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "pack_zip_pouch.glb"))


if __name__ == "__main__":
    build_pack_gable_milk()
    build_pack_brick_tetra()
    build_pack_straw_pouch()
    build_pack_tall_milk_bottle()
    build_pack_yogurt_cup()
    build_pack_yogurt_drink_bottle()
    build_pack_yogurt_round_pot()
    build_pack_yogurt_jar()
    build_pack_cheese_tray()
    build_pack_tall_snack_box()
    build_pack_coconut_bottle()
    build_pack_fluted_juice_bottle()
    build_pack_soda_can()
    build_pack_carafe_juice()
    build_pack_pet_water()
    build_pack_citrus_bottle()
    build_pack_hex_honey_bottle()
    build_pack_watermelon_jug()
    build_pack_square_tea_bottle()
    build_pack_pear_bottle()
    build_pack_bakery_bag()
    build_pack_granola_bar()
    build_pack_fruit_clamshell()
    build_pack_zip_pouch()
