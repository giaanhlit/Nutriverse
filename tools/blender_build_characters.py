"""Build stylized low-poly 3D characters, Nutri Seal trophy & pedestal via Blender 5.3.0."""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_utils import (
    add_capsule,
    add_cylinder,
    add_lathe,
    add_rounded_box,
    add_sphere,
    export_glb,
    ground_scene_to_z0,
    make_empty,
    make_material,
    make_mesh_object,
    reset_scene,
)

OUT_DIR = "/Users/giaanh/Documents/Nutriverse/assets/models/rebuild/characters"


def add_cartoon_face(head_pivot, eye_y=-0.135, eye_z=0.02, eye_sep=0.056, eye_scale=1.0, brow_tilt=0.0, brow_color=(0.24, 0.16, 0.12), smile_w=0.042, open_grin=False):
    """Build expressive stylized glossy cartoon eyes, highlights, brows, rosy cheeks, nose, and smile on -Y front."""
    white = make_material("Face_White", (0.98, 0.98, 0.99), roughness=0.22)
    iris = make_material("Face_Iris", (0.14, 0.25, 0.38), roughness=0.14)
    pupil = make_material("Face_Pupil", (0.04, 0.06, 0.10), roughness=0.08)
    cheek_mat = make_material("Face_Cheek", (1.0, 0.56, 0.62), roughness=0.65)
    brow_mat = make_material("Face_Brow", brow_color, roughness=0.55)
    mouth_mat = make_material("Face_Mouth", (0.78, 0.24, 0.28), roughness=0.45)

    for side in (-1, 1):
        sx = side * eye_sep
        # Sclera oval
        add_sphere(
            f"Eye_White_{'L' if side < 0 else 'R'}",
            radius=0.028 * eye_scale,
            scale=(0.88, 0.45, 1.12),
            mat=white,
            parent=head_pivot,
            location=(sx, eye_y, eye_z),
        )
        # Iris + pupil protruding slightly
        add_sphere(
            f"Eye_Pupil_{'L' if side < 0 else 'R'}",
            radius=0.017 * eye_scale,
            scale=(0.92, 0.5, 1.08),
            mat=pupil,
            parent=head_pivot,
            location=(sx * 0.98, eye_y - 0.008 * eye_scale, eye_z),
        )
        # Catchlight sparkle
        add_sphere(
            f"Eye_Glint_{'L' if side < 0 else 'R'}",
            radius=0.0065 * eye_scale,
            scale=(1.0, 0.6, 1.0),
            mat=white,
            parent=head_pivot,
            location=(sx - 0.006 * eye_scale, eye_y - 0.015 * eye_scale, eye_z + 0.009 * eye_scale),
        )
        # Eyebrow
        add_capsule(
            f"Eyebrow_{'L' if side < 0 else 'R'}",
            radius=0.006 * eye_scale,
            length=0.032 * eye_scale,
            mat=brow_mat,
            parent=head_pivot,
            location=(sx, eye_y - 0.004, eye_z + 0.042 * eye_scale),
            rotation=(0.0, math.pi / 2 + side * brow_tilt, 0.0),
        )
        # Rosy cheek pill
        add_sphere(
            f"Cheek_{'L' if side < 0 else 'R'}",
            radius=0.022 * eye_scale,
            scale=(1.2, 0.45, 0.72),
            mat=cheek_mat,
            parent=head_pivot,
            location=(sx + side * 0.022 * eye_scale, eye_y + 0.015, eye_z - 0.032 * eye_scale),
        )

    # Smile curve / open playful mouth
    if open_grin:
        add_sphere(
            "Mouth_Grin",
            radius=smile_w,
            scale=(1.35, 0.5, 0.72),
            mat=mouth_mat,
            parent=head_pivot,
            location=(0.0, eye_y - 0.004, eye_z - 0.056 * eye_scale),
        )
        for tx in (-0.018, 0.018):
            add_rounded_box(
                f"Tooth_{tx:.2f}",
                size=(0.016, 0.012, 0.018),
                bevel=0.004,
                mat=white,
                parent=head_pivot,
                location=(tx, eye_y - 0.014, eye_z - 0.044 * eye_scale),
            )
    else:
        add_capsule(
            "Mouth_Smile",
            radius=0.0065,
            length=smile_w,
            mat=mouth_mat,
            parent=head_pivot,
            location=(0.0, eye_y - 0.006, eye_z - 0.048 * eye_scale),
            rotation=(0.0, math.pi / 2, 0.0),
        )


def add_articulated_arm(parent_torso, side, shoulder_pos, upper_len, fore_len, radius, sleeve_mat, skin_mat, glove_mat=None):
    """Build articulated Arm + Forearm + Hand hierarchy for natural animation."""
    tag = "L" if side < 0 else "R"
    arm_pivot = make_empty(f"Arm{tag}", location=shoulder_pos, parent=parent_torso)
    add_capsule(
        f"UpperArm_{tag}",
        radius=radius * 1.1,
        length=upper_len,
        mat=sleeve_mat,
        parent=arm_pivot,
        location=(0.0, 0.0, -upper_len * 0.5),
    )
    fore_pivot = make_empty(f"Forearm{tag}", location=(0.0, 0.0, -(upper_len + 0.01)), parent=arm_pivot)
    add_capsule(
        f"LowerArm_{tag}",
        radius=radius * 0.92,
        length=fore_len,
        mat=skin_mat,
        parent=fore_pivot,
        location=(0.0, 0.0, -fore_len * 0.5),
    )
    hand_mat = glove_mat or skin_mat
    add_sphere(
        f"Hand_{tag}",
        radius=radius * 1.32,
        scale=(1.0, 1.05, 0.95),
        mat=hand_mat,
        parent=fore_pivot,
        location=(0.0, 0.0, -(fore_len + radius * 0.6)),
    )
    return arm_pivot, fore_pivot


def add_articulated_leg(parent_body, side, hip_pos, leg_len, radius, pants_mat, shoe_mat, sole_mat):
    """Build articulated Leg + chunky stylized cartoon sneaker."""
    tag = "L" if side < 0 else "R"
    leg_pivot = make_empty(f"Leg{tag}", location=hip_pos, parent=parent_body)
    add_capsule(
        f"LegMesh_{tag}",
        radius=radius,
        length=leg_len,
        mat=pants_mat,
        parent=leg_pivot,
        location=(0.0, 0.0, -leg_len * 0.5),
    )
    # Chunky sneaker with white sole
    shoe_z = -(leg_len + 0.036)
    add_rounded_box(
        f"ShoeUpper_{tag}",
        size=(radius * 2.5, radius * 3.4, 0.075),
        bevel=0.02,
        mat=shoe_mat,
        parent=leg_pivot,
        location=(0.0, -0.025, shoe_z + 0.01),
    )
    add_rounded_box(
        f"ShoeSole_{tag}",
        size=(radius * 2.65, radius * 3.55, 0.026),
        bevel=0.008,
        mat=sole_mat,
        parent=leg_pivot,
        location=(0.0, -0.025, shoe_z - 0.024),
    )
    return leg_pivot


def build_bibi():
    """Bibi: Cute eco-sprout kid explorer with twin leaf sprout, tunic, star badge & backpack."""
    reset_scene()
    root = make_empty("Root_Bibi")
    body = make_empty("BodyRoot", location=(0.0, 0.0, 0.0), parent=root)

    skin = make_material("Bibi_Skin", (1.0, 0.85, 0.75), roughness=0.58)
    hair = make_material("Bibi_Hair", (0.28, 0.17, 0.12), roughness=0.52)
    mint_tunic = make_material("Bibi_Tunic", (0.14, 0.72, 0.48), roughness=0.5)
    cream_collar = make_material("Bibi_Collar", (1.0, 0.95, 0.72), roughness=0.45)
    gold = make_material("Bibi_Gold", (1.0, 0.80, 0.24), roughness=0.28, metallic=0.25)
    shorts = make_material("Bibi_Shorts", (0.18, 0.44, 0.68), roughness=0.6)
    backpack = make_material("Bibi_Backpack", (0.98, 0.56, 0.16), roughness=0.5)
    leaf_mat = make_material("Bibi_SproutLeaf", (0.48, 0.86, 0.26), roughness=0.42)
    shoe_mat = make_material("Bibi_Shoe", (0.16, 0.70, 0.48), roughness=0.42)
    sole_mat = make_material("Bibi_Sole", (0.97, 0.97, 0.96), roughness=0.5)

    # Legs (hip at z=0.33)
    add_articulated_leg(body, -1, (-0.085, 0.0, 0.34), 0.22, 0.052, shorts, shoe_mat, sole_mat)
    add_articulated_leg(body, 1, (0.085, 0.0, 0.34), 0.22, 0.052, shorts, shoe_mat, sole_mat)

    # Torso (pelvis-to-chest flared cute tunic)
    torso = make_empty("Torso", location=(0.0, 0.0, 0.36), parent=body)
    add_lathe(
        "Bibi_TunicMesh",
        [
            (0.165, 0.0),
            (0.185, 0.05),
            (0.165, 0.18),
            (0.142, 0.32),
            (0.115, 0.39),
            (0.065, 0.42),
        ],
        segs=20,
        mat=mint_tunic,
        parent=torso,
    )
    # Rounded sailor/explorer collar + star badge
    add_cylinder("Bibi_CollarRing", 0.128, 0.105, 0.045, segs=18, bevel=0.01, mat=cream_collar, parent=torso, location=(0.0, 0.0, 0.385))
    add_cylinder("Bibi_StarBadge", 0.042, 0.042, 0.018, segs=6, bevel=0.005, mat=gold, parent=torso, location=(0.0, -0.148, 0.27), rotation=(math.pi / 2, 0.0, 0.0))

    # Explorer backpack on +Y (back)
    add_rounded_box("Bibi_Backpack", (0.21, 0.12, 0.25), bevel=0.032, mat=backpack, parent=torso, location=(0.0, 0.17, 0.23))
    add_rounded_box("Bibi_PackPocket", (0.15, 0.045, 0.11), bevel=0.015, mat=gold, parent=torso, location=(0.0, 0.235, 0.18))

    # Arms
    add_articulated_arm(torso, -1, (-0.17, 0.0, 0.34), 0.13, 0.11, 0.04, mint_tunic, skin)
    add_articulated_arm(torso, 1, (0.17, 0.0, 0.34), 0.13, 0.11, 0.04, mint_tunic, skin)

    # Cute oversized cartoon Head (pivot at z=0.43 above torso)
    head = make_empty("Head", location=(0.0, 0.0, 0.44), parent=torso)
    add_sphere("Bibi_HeadSphere", radius=0.175, scale=(1.04, 0.98, 0.96), u_segs=22, v_segs=16, mat=skin, parent=head, location=(0.0, 0.0, 0.165))
    # Cute rounded ears
    for side in (-1, 1):
        add_sphere(f"Bibi_Ear_{'L' if side < 0 else 'R'}", radius=0.036, scale=(0.65, 0.8, 1.0), mat=skin, parent=head, location=(side * 0.172, 0.01, 0.15))

    # Sculpted bob hair helmet + front bangs + twin side puffs (offset slightly back so clean hairline, zero jagged overlap!)
    add_sphere("Bibi_HairCap", radius=0.188, scale=(1.04, 1.02, 0.96), u_segs=20, v_segs=14, mat=hair, parent=head, location=(0.0, 0.042, 0.195))
    for bx in (-0.09, -0.03, 0.03, 0.09):
        add_sphere(f"Bibi_Bang_{bx:.2f}", radius=0.048, scale=(1.1, 0.85, 0.85), mat=hair, parent=head, location=(bx, -0.145, 0.265))
    for side in (-1, 1):
        add_sphere(f"Bibi_SideHair_{'L' if side < 0 else 'R'}", radius=0.072, scale=(0.8, 0.95, 1.25), mat=hair, parent=head, location=(side * 0.165, 0.035, 0.17))

    # Twin Sprout Leaf Antenna
    sprout = make_empty("Accessory_Sprout", location=(0.0, 0.0, 0.355), parent=head)
    add_capsule("Sprout_Stem", radius=0.012, length=0.08, mat=leaf_mat, parent=sprout, location=(0.0, 0.0, 0.04))
    for side in (-1, 1):
        add_sphere(
            f"Sprout_Leaf_{'L' if side < 0 else 'R'}",
            radius=0.055,
            scale=(1.35, 0.65, 0.42),
            mat=leaf_mat,
            parent=sprout,
            location=(side * 0.055, 0.0, 0.095),
            rotation=(0.15, side * -0.45, 0.0),
        )

    # Expressive face on -Y
    nose_mat = make_material("Bibi_Nose", (0.98, 0.72, 0.62), roughness=0.5)
    add_sphere("Bibi_Nose", radius=0.016, scale=(1.1, 0.8, 0.9), mat=nose_mat, parent=head, location=(0.0, -0.172, 0.145))
    add_cartoon_face(head, eye_y=-0.162, eye_z=0.178, eye_sep=0.062, eye_scale=1.1, smile_w=0.045)

    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "bibi.glb"))


def build_professor_nutri():
    """Giáo sư Nutri: Wise friendly food-safety professor with lab coat, bow tie, glasses & tablet."""
    reset_scene()
    root = make_empty("Root_Professor")
    body = make_empty("BodyRoot", parent=root)

    skin = make_material("Prof_Skin", (1.0, 0.85, 0.74), roughness=0.58)
    hair_white = make_material("Prof_WhiteHair", (0.95, 0.96, 0.98), roughness=0.52)
    coat = make_material("Prof_Coat", (0.98, 0.99, 1.0), roughness=0.48)
    vest = make_material("Prof_Vest", (0.16, 0.66, 0.56), roughness=0.55)
    bowtie = make_material("Prof_Bowtie", (0.96, 0.56, 0.16), roughness=0.4)
    pants = make_material("Prof_Pants", (0.20, 0.30, 0.42), roughness=0.62)
    shoes = make_material("Prof_Shoes", (0.34, 0.22, 0.14), roughness=0.45)
    sole = make_material("Prof_Sole", (0.92, 0.92, 0.92), roughness=0.55)
    glasses_frame = make_material("Prof_Glasses", (0.12, 0.52, 0.72), roughness=0.25, metallic=0.6)
    tablet_body = make_material("Prof_Tablet", (0.14, 0.20, 0.28), roughness=0.35, metallic=0.3)
    tablet_screen = make_material("Prof_Screen", (0.36, 0.92, 0.78), roughness=0.2, emission=(0.24, 0.85, 0.68), emission_strength=0.65)

    # Legs (tall proportions)
    add_articulated_leg(body, -1, (-0.11, 0.0, 0.54), 0.42, 0.064, pants, shoes, sole)
    add_articulated_leg(body, 1, (0.11, 0.0, 0.54), 0.42, 0.064, pants, shoes, sole)

    # Torso & Lab Coat
    torso = make_empty("Torso", location=(0.0, 0.0, 0.56), parent=body)
    add_lathe(
        "Prof_LabCoat",
        [
            (0.245, -0.05),
            (0.24, 0.12),
            (0.225, 0.34),
            (0.205, 0.52),
            (0.165, 0.60),
            (0.08, 0.64),
        ],
        segs=22,
        mat=coat,
        parent=torso,
    )
    # Mint inner vest panel on front
    add_rounded_box("Prof_VestPanel", (0.18, 0.04, 0.38), bevel=0.012, mat=vest, parent=torso, location=(0.0, -0.195, 0.39))
    # Lab coat lapels + pocket
    for side in (-1, 1):
        add_rounded_box(
            f"Prof_Lapel_{'L' if side < 0 else 'R'}",
            size=(0.07, 0.03, 0.26),
            bevel=0.008,
            mat=coat,
            parent=torso,
            location=(side * 0.115, -0.208, 0.43),
            rotation=(0.0, side * 0.22, 0.0),
        )
    # Cute bow tie
    for side in (-1, 1):
        add_cylinder(
            f"Prof_Bow_{'L' if side < 0 else 'R'}",
            0.036,
            0.015,
            0.06,
            segs=8,
            bevel=0.004,
            mat=bowtie,
            parent=torso,
            location=(side * 0.035, -0.222, 0.54),
            rotation=(0.0, side * -math.pi / 2, 0.0),
        )
    add_sphere("Prof_BowKnot", radius=0.018, mat=bowtie, parent=torso, location=(0.0, -0.225, 0.54))

    # Arms + Digital Nutri-Tablet held in Left Hand
    armL, foreL = add_articulated_arm(torso, -1, (-0.245, 0.0, 0.52), 0.21, 0.18, 0.048, coat, skin)
    armR, foreR = add_articulated_arm(torso, 1, (0.245, 0.0, 0.52), 0.21, 0.18, 0.048, coat, skin)
    # Attach tablet cleanly to ForearmL
    add_rounded_box("Prof_Tablet", (0.16, 0.02, 0.21), bevel=0.008, mat=tablet_body, parent=foreL, location=(-0.02, -0.08, -0.19), rotation=(0.95, 0.1, 0.25))
    add_rounded_box("Prof_TabletScreen", (0.135, 0.01, 0.175), bevel=0.003, mat=tablet_screen, parent=foreL, location=(-0.02, -0.09, -0.19), rotation=(0.95, 0.1, 0.25))

    # Head
    head = make_empty("Head", location=(0.0, 0.0, 0.66), parent=torso)
    add_sphere("Prof_HeadSphere", radius=0.185, scale=(1.0, 0.96, 1.05), u_segs=22, v_segs=16, mat=skin, parent=head, location=(0.0, 0.0, 0.19))
    for side in (-1, 1):
        add_sphere(f"Prof_Ear_{'L' if side < 0 else 'R'}", radius=0.036, scale=(0.6, 0.85, 1.0), mat=skin, parent=head, location=(side * 0.182, 0.0, 0.18))
    # Fluffy professor crown & side tufts + mustache
    add_sphere("Prof_HairBack", radius=0.19, scale=(1.02, 0.96, 0.86), mat=hair_white, parent=head, location=(0.0, 0.045, 0.22))
    for side in (-1, 1):
        add_sphere(f"Prof_HairSide_{'L' if side < 0 else 'R'}", radius=0.068, scale=(0.8, 1.0, 0.85), mat=hair_white, parent=head, location=(side * 0.165, 0.02, 0.24))
        # Fluffy mustache
        add_sphere(f"Prof_Stache_{'L' if side < 0 else 'R'}", radius=0.042, scale=(1.35, 0.65, 0.72), mat=hair_white, parent=head, location=(side * 0.04, -0.175, 0.125), rotation=(0.0, side * -0.18, 0.0))

    # Stylized round glasses (torus rings + bridge + temples)
    for side in (-1, 1):
        gx = side * 0.064
        bm = bmesh.new()
        segs_m, segs_r = 20, 8
        R, r = 0.046, 0.0075
        rings = []
        for i in range(segs_m):
            phi = (2 * math.pi * i) / segs_m
            ring = []
            for j in range(segs_r):
                th = (2 * math.pi * j) / segs_r
                cx = (R + r * math.cos(th)) * math.cos(phi)
                cz = (R + r * math.cos(th)) * math.sin(phi)
                cy = r * math.sin(th)
                ring.append(bm.verts.new((cx, cy, cz)))
            rings.append(ring)
        for i in range(segs_m):
            inext = (i + 1) % segs_m
            for j in range(segs_r):
                jnext = (j + 1) % segs_r
                bm.faces.new((rings[i][j], rings[inext][j], rings[inext][jnext], rings[i][jnext]))
        make_mesh_object(f"Prof_Glass_{'L' if side < 0 else 'R'}", bm, mat=glasses_frame, parent=head, location=(gx, -0.185, 0.205))
    add_capsule("Prof_GlassBridge", radius=0.007, length=0.042, mat=glasses_frame, parent=head, location=(0.0, -0.188, 0.208), rotation=(0.0, math.pi / 2, 0.0))

    add_sphere("Prof_Nose", radius=0.026, scale=(0.95, 1.0, 0.85), mat=skin, parent=head, location=(0.0, -0.192, 0.165))
    add_cartoon_face(head, eye_y=-0.168, eye_z=0.205, eye_sep=0.064, eye_scale=0.95, brow_color=(0.88, 0.9, 0.94), smile_w=0.042)

    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "professor_nutri.glb"))


def build_mr_germ():
    """Mr. Germ: Playful mischievous non-scary cartoon microbe villain with cape, jaunty crown & spores."""
    reset_scene()
    root = make_empty("Root_MrGerm")
    body = make_empty("BodyRoot", parent=root)

    germ_purple = make_material("Germ_Purple", (0.58, 0.30, 0.84), roughness=0.45)
    germ_belly = make_material("Germ_Belly", (0.76, 0.56, 0.96), roughness=0.52)
    germ_spot = make_material("Germ_Spot", (0.42, 0.85, 0.32), roughness=0.48)
    cape_mat = make_material("Germ_Cape", (0.34, 0.14, 0.52), roughness=0.62)
    crown_mat = make_material("Germ_Crown", (1.0, 0.78, 0.20), roughness=0.28, metallic=0.35)
    shoe_mat = make_material("Germ_Boots", (0.28, 0.16, 0.44), roughness=0.48)
    sole_mat = make_material("Germ_Sole", (0.86, 0.94, 0.44), roughness=0.45)

    # Stubby legs
    add_articulated_leg(body, -1, (-0.11, 0.0, 0.24), 0.14, 0.05, germ_purple, shoe_mat, sole_mat)
    add_articulated_leg(body, 1, (0.11, 0.0, 0.24), 0.14, 0.05, germ_purple, shoe_mat, sole_mat)

    torso = make_empty("Torso", location=(0.0, 0.0, 0.22), parent=body)
    # Plump pear-shaped microbe torso-head
    add_lathe(
        "Germ_PearBody",
        [
            (0.18, 0.0),
            (0.28, 0.12),
            (0.31, 0.28),
            (0.28, 0.46),
            (0.21, 0.62),
            (0.12, 0.72),
            (0.03, 0.76),
        ],
        segs=22,
        mat=germ_purple,
        parent=torso,
    )
    add_sphere("Germ_BellyPatch", radius=0.19, scale=(0.95, 0.48, 0.96), mat=germ_belly, parent=torso, location=(0.0, -0.205, 0.28))
    # Playful lime microbe dimple spots
    for sx, sy, sz, sr in [(-0.22, 0.08, 0.35, 0.042), (0.24, -0.05, 0.42, 0.038), (0.05, 0.24, 0.48, 0.048), (-0.12, 0.22, 0.24, 0.035)]:
        add_sphere(f"Germ_Spot_{sx:.2f}", radius=sr, mat=germ_spot, parent=torso, location=(sx, sy, sz))

    # Tiny fluttering mischief cape on +Y
    add_rounded_box("Germ_Cape", (0.42, 0.03, 0.44), bevel=0.012, mat=cape_mat, parent=torso, location=(0.0, 0.27, 0.28), rotation=(0.24, 0.0, 0.0))

    # Stubby arms
    add_articulated_arm(torso, -1, (-0.28, 0.0, 0.38), 0.12, 0.11, 0.042, germ_purple, germ_belly)
    add_articulated_arm(torso, 1, (0.28, 0.0, 0.38), 0.12, 0.11, 0.042, germ_purple, germ_belly)

    head = make_empty("Head", location=(0.0, 0.0, 0.46), parent=torso)
    # Goofy tilted crown + soft antennae bumps
    crown = make_empty("CapCrown", location=(0.06, 0.0, 0.30), rotation=(0.12, 0.28, 0.0), parent=head)
    add_cylinder("Germ_CrownBase", 0.11, 0.145, 0.10, segs=8, bevel=0.008, mat=crown_mat, parent=crown, location=(0.0, 0.0, 0.04))
    for i in range(6):
        a = (i / 6.0) * math.pi * 2
        add_sphere(f"Germ_CrownTip_{i}", radius=0.025, mat=crown_mat, parent=crown, location=(math.cos(a) * 0.13, math.sin(a) * 0.13, 0.10))

    # Floating harmless puff spores orbit pivot
    spores = make_empty("SporeGroup", location=(0.0, 0.0, 0.42), parent=torso)
    for i in range(5):
        a = (i / 5.0) * math.pi * 2
        add_sphere(
            f"Germ_Puff_{i}",
            radius=0.042 + (i % 2) * 0.012,
            mat=germ_spot if i % 2 == 0 else crown_mat,
            parent=spores,
            location=(math.cos(a) * 0.42, math.sin(a) * 0.42, ((i % 3) - 1) * 0.14),
        )

    # Mischievous cheeky grin & asymmetric brows (not scary!)
    add_cartoon_face(head, eye_y=-0.255, eye_z=0.06, eye_sep=0.088, eye_scale=1.22, brow_tilt=-0.38, brow_color=(0.24, 0.08, 0.38), smile_w=0.072, open_grin=True)

    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "mr_germ.glb"))


def build_cashier():
    """Cô Thu Ngân: Warm canteen cashier with crisp emerald apron, bakery visor cap & friendly smile."""
    reset_scene()
    root = make_empty("Root_Cashier")
    body = make_empty("BodyRoot", parent=root)

    skin = make_material("Cash_Skin", (1.0, 0.85, 0.74), roughness=0.58)
    hair = make_material("Cash_Hair", (0.20, 0.13, 0.10), roughness=0.5)
    shirt = make_material("Cash_Shirt", (1.0, 0.56, 0.44), roughness=0.52)
    apron = make_material("Cash_Apron", (0.12, 0.65, 0.42), roughness=0.5)
    apron_trim = make_material("Cash_Trim", (1.0, 0.96, 0.78), roughness=0.45)
    pants = make_material("Cash_Pants", (0.18, 0.28, 0.38), roughness=0.6)
    shoes = make_material("Cash_Shoes", (0.24, 0.60, 0.44), roughness=0.45)
    sole = make_material("Cash_Sole", (0.98, 0.98, 0.96), roughness=0.55)
    gold = make_material("Cash_Badge", (1.0, 0.82, 0.25), roughness=0.25, metallic=0.35)

    add_articulated_leg(body, -1, (-0.10, 0.0, 0.52), 0.40, 0.06, pants, shoes, sole)
    add_articulated_leg(body, 1, (0.10, 0.0, 0.52), 0.40, 0.06, pants, shoes, sole)

    torso = make_empty("Torso", location=(0.0, 0.0, 0.54), parent=body)
    add_lathe(
        "Cash_ShirtMesh",
        [(0.20, 0.0), (0.215, 0.16), (0.20, 0.36), (0.175, 0.50), (0.09, 0.58)],
        segs=20,
        mat=shirt,
        parent=torso,
    )
    # Full front apron + pocket + badge
    add_rounded_box("Cash_ApronSkirt", (0.34, 0.06, 0.44), bevel=0.018, mat=apron, parent=torso, location=(0.0, -0.185, 0.20))
    add_rounded_box("Cash_ApronBib", (0.22, 0.04, 0.22), bevel=0.01, mat=apron, parent=torso, location=(0.0, -0.18, 0.44))
    add_rounded_box("Cash_ApronPocket", (0.17, 0.03, 0.11), bevel=0.008, mat=apron_trim, parent=torso, location=(0.0, -0.215, 0.20))
    add_cylinder("Cash_Badge", 0.034, 0.034, 0.015, segs=12, bevel=0.004, mat=gold, parent=torso, location=(0.065, -0.205, 0.47), rotation=(math.pi / 2, 0.0, 0.0))

    add_articulated_arm(torso, -1, (-0.21, 0.0, 0.48), 0.19, 0.17, 0.044, shirt, skin)
    add_articulated_arm(torso, 1, (0.21, 0.0, 0.48), 0.19, 0.17, 0.044, shirt, skin)

    head = make_empty("Head", location=(0.0, 0.0, 0.60), parent=torso)
    add_cylinder("Cash_Neck", 0.068, 0.072, 0.10, segs=14, mat=skin, parent=head, location=(0.0, 0.0, 0.02))
    add_sphere("Cash_HeadSphere", radius=0.175, scale=(1.0, 0.96, 1.03), mat=skin, parent=head, location=(0.0, 0.0, 0.155))
    add_sphere("Cash_HairCap", radius=0.184, scale=(1.02, 1.02, 0.94), mat=hair, parent=head, location=(0.0, 0.038, 0.178))
    add_sphere("Cash_HairBun", radius=0.095, mat=hair, parent=head, location=(0.0, 0.16, 0.255))
    # Friendly green visor cap
    add_cylinder("Cash_CapCrown", 0.168, 0.155, 0.08, segs=18, bevel=0.015, mat=apron, parent=head, location=(0.0, 0.0, 0.280))
    add_rounded_box("Cash_CapVisor", (0.21, 0.14, 0.025), bevel=0.01, mat=apron_trim, parent=head, location=(0.0, -0.17, 0.250), rotation=(0.15, 0.0, 0.0))

    add_sphere("Cash_Nose", radius=0.018, mat=skin, parent=head, location=(0.0, -0.174, 0.135))
    add_cartoon_face(head, eye_y=-0.164, eye_z=0.165, eye_sep=0.06, eye_scale=1.05, smile_w=0.046)

    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "cashier.glb"))


def build_nutri_seal_and_pedestal():
    """Build glowing golden Nutri Seal Emblem + museum fluted Pedestal."""
    # 1. Nutri Seal Emblem (centered around origin for easy spinning on pedestal & modal canvas)
    reset_scene()
    gold = make_material("Seal_Gold", (1.0, 0.80, 0.20), roughness=0.22, metallic=0.65, emission=(0.45, 0.30, 0.02), emission_strength=0.15)
    rim_gold = make_material("Seal_RimGold", (1.0, 0.90, 0.48), roughness=0.18, metallic=0.75)
    emerald = make_material("Seal_Emerald", (0.14, 0.80, 0.48), roughness=0.16, metallic=0.15, emission=(0.08, 0.55, 0.30), emission_strength=0.42)
    pearl = make_material("Seal_Pearl", (0.98, 0.99, 0.98), roughness=0.25)

    root = make_empty("Root_NutriSeal")
    # Medallion Coin Body
    add_cylinder("Seal_CoreDisc", 0.24, 0.24, 0.075, segs=28, bevel=0.018, mat=gold, parent=root, rotation=(math.pi / 2, 0.0, 0.0))
    # 8 scalloped crest petals around rim
    for i in range(10):
        a = (i / 10.0) * math.pi * 2
        add_sphere(
            f"Seal_Petal_{i}",
            radius=0.056,
            scale=(1.0, 0.65, 1.0),
            mat=rim_gold,
            parent=root,
            location=(math.cos(a) * 0.265, 0.0, math.sin(a) * 0.265),
        )
    # Central Emerald Leaf-Heart Badge on front & back
    for sy in (-0.042, 0.042):
        add_cylinder(
            f"Seal_CenterGem_{'F' if sy < 0 else 'B'}",
            0.135,
            0.135,
            0.022,
            segs=20,
            bevel=0.008,
            mat=emerald,
            parent=root,
            location=(0.0, sy, 0.0),
            rotation=(math.pi / 2, 0.0, 0.0),
        )
        add_sphere(
            f"Seal_StarCore_{'F' if sy < 0 else 'B'}",
            radius=0.046,
            scale=(1.0, 0.55, 1.35),
            mat=pearl,
            parent=root,
            location=(0.0, sy * 1.32, 0.0),
        )
    # Top Crown Finial
    add_cylinder("Seal_Crown", 0.04, 0.07, 0.08, segs=8, bevel=0.006, mat=rim_gold, parent=root, location=(0.0, 0.0, 0.34))
    export_glb(os.path.join(OUT_DIR, "nutri_seal.glb"))

    # 2. Fluted Exhibition Pedestal
    reset_scene()
    marble = make_material("Ped_Marble", (0.98, 0.97, 0.94), roughness=0.35)
    trim = make_material("Ped_Gold", (1.0, 0.80, 0.26), roughness=0.26, metallic=0.45)
    emerald_glow = make_material("Ped_Glow", (0.14, 0.78, 0.48), roughness=0.25, emission=(0.12, 0.68, 0.40), emission_strength=0.5)

    p_root = make_empty("Root_Pedestal")
    add_cylinder("Ped_PlinthBottom", 0.68, 0.64, 0.14, segs=24, bevel=0.02, mat=marble, parent=p_root, location=(0.0, 0.0, 0.07))
    add_cylinder("Ped_GoldBandLow", 0.60, 0.58, 0.05, segs=24, bevel=0.01, mat=trim, parent=p_root, location=(0.0, 0.0, 0.16))
    add_cylinder("Ped_Column", 0.46, 0.44, 0.56, segs=16, bevel=0.015, mat=marble, parent=p_root, location=(0.0, 0.0, 0.46))
    add_cylinder("Ped_CapGold", 0.56, 0.62, 0.09, segs=24, bevel=0.018, mat=trim, parent=p_root, location=(0.0, 0.0, 0.78))
    add_cylinder("Ped_TopPad", 0.52, 0.52, 0.04, segs=24, bevel=0.01, mat=emerald_glow, parent=p_root, location=(0.0, 0.0, 0.84))
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "nutri_pedestal.glb"))


if __name__ == "__main__":
    build_bibi()
    build_professor_nutri()
    build_mr_germ()
    build_cashier()
    build_nutri_seal_and_pedestal()
