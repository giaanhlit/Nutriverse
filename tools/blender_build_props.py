"""Build stylized low-poly 3D canteen fixtures, shelves, POS, basket, and outdoor props via Blender 5.3.0."""

import math
import os
import sys
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_utils import (
    add_capsule,
    add_cylinder,
    add_flat_label_quad,
    add_rounded_box,
    add_sphere,
    export_glb,
    ground_scene_to_z0,
    make_empty,
    make_material,
    reset_scene,
)

OUT_DIR = "/Users/giaanh/Documents/Nutriverse/assets/models/rebuild/props"


def build_shelf(is_chilled=False):
    """
    Boutique multi-layered display shelf / dairy chiller matching exact gameplay tiers [0.56, 1.12, 1.68]m!
    Includes dedicated material slots (`Mat_Frame`, `Mat_Roof`, `Mat_Base`, `Mat_Plinth`, `Mat_Plank`,
    `Mat_Rail`, `Mat_TrimMetal`, `Mat_Back`, `Mat_BackArt`, `Mat_LED`, `Mat_Glass`, `Sign_Header`)
    and integrated under-tier + inner-pillar + canopy LED light bars across BOTH standard & chilled shelves.
    """
    reset_scene()
    root = make_empty("Root_ChilledShelf" if is_chilled else "Root_StandardShelf")

    m_frame = make_material(
        "Mat_Frame",
        (0.12, 0.58, 0.92) if is_chilled else (0.14, 0.66, 0.60),
        roughness=0.34 if is_chilled else 0.46,
        metallic=0.14 if is_chilled else 0.05,
    )
    m_roof = make_material("Mat_Roof", (0.28, 0.68, 0.84), roughness=0.40, metallic=0.08)
    m_base = make_material("Mat_Base", (0.10, 0.30, 0.38), roughness=0.46, metallic=0.06)
    m_plinth = make_material("Mat_Plinth", (0.18, 0.24, 0.28), roughness=0.38, metallic=0.32)
    m_back = make_material("Mat_Back", (0.45, 0.58, 0.65), roughness=0.64)
    m_back_art = make_material("Mat_BackArt", (1.0, 1.0, 1.0), roughness=0.62)
    m_plank = make_material("Mat_Plank", (0.36, 0.52, 0.58), roughness=0.44 if is_chilled else 0.54)
    m_rail = make_material("Mat_Rail", (0.14, 0.28, 0.34), roughness=0.40)
    m_metal = make_material("Mat_TrimMetal", (0.86, 0.78, 0.52), roughness=0.26, metallic=0.68)
    m_glass = make_material("Mat_Glass", (0.68, 0.88, 0.94), roughness=0.14, alpha=0.34, ior=1.48)
    m_led = make_material("Mat_LED", (0.94, 0.98, 1.0), roughness=0.18, emission=(0.88, 0.96, 1.0), emission_strength=1.15)
    m_sign = make_material("Mat_HeaderSign", (1.0, 1.0, 1.0), roughness=0.44)

    width, depth, height = 2.85, 0.72, 2.20
    tiers = [0.56, 1.12, 1.68]

    # 1. Recessed kick plinth + contrasting sculpted lower base deck + louvers
    add_rounded_box("Shelf_PlinthSub", (width - 0.04, depth - 0.08, 0.08), bevel=0.01, mat=m_plinth, parent=root, location=(0.0, 0.0, 0.04))
    add_rounded_box("Shelf_DeckBase", (width + 0.06, depth + 0.02, 0.11), bevel=0.02, mat=m_base, parent=root, location=(0.0, 0.0, 0.115))
    add_rounded_box("Shelf_BaseMetalBead", (width + 0.08, 0.02, 0.022), bevel=0.005, mat=m_metal, parent=root, location=(0.0, -depth * 0.5 - 0.008, 0.165))
    for vx in (-0.95, -0.48, 0.0, 0.48, 0.95):
        add_rounded_box(f"Shelf_BaseLouver_{vx:.2f}", (0.34, 0.024, 0.036), bevel=0.006, mat=m_metal, parent=root, location=(vx, -depth * 0.5 - 0.006, 0.112))

    # 2. Left & Right Sculpted Side Pillars + vertical color inlays + inner glowing showcase LED strips
    for side in (-1, 1):
        sx = side * (width * 0.5)
        tag = "L" if side < 0 else "R"
        add_rounded_box(f"Shelf_Post_{tag}", (0.095, depth, height - 0.04), bevel=0.024, mat=m_frame, parent=root, location=(sx, 0.0, height * 0.5 + 0.02))
        # Contrasting decorative vertical inlay stripe along front edge of each pillar
        add_rounded_box(f"Shelf_PillarTrim_{tag}", (0.036, 0.035, height - 0.24), bevel=0.008, mat=m_roof, parent=root, location=(sx, -depth * 0.5 + 0.005, height * 0.54))
        add_rounded_box(f"Shelf_PillarMetal_{tag}", (0.018, 0.022, height - 0.26), bevel=0.004, mat=m_metal, parent=root, location=(sx - side * 0.032, -depth * 0.5 + 0.014, height * 0.54))
        # Built-in vertical inner-pillar accent light strip + sleek channel housing
        add_rounded_box(f"Shelf_SideLEDHousing_{tag}", (0.018, 0.030, height - 0.34), bevel=0.004, mat=m_metal, parent=root, location=(sx - side * 0.046, -depth * 0.5 + 0.062, height * 0.52))
        add_rounded_box(f"Shelf_SideLED_{tag}", (0.012, 0.020, height - 0.38), bevel=0.003, mat=m_led, parent=root, location=(sx - side * 0.052, -depth * 0.5 + 0.060, height * 0.52))

        if is_chilled:
            add_rounded_box(
                f"Shelf_FrostGlass_{tag}",
                (0.024, depth - 0.18, height - 0.44),
                bevel=0.004,
                mat=m_glass,
                parent=root,
                location=(sx - side * 0.036, -0.02, height * 0.5),
            )

    # 3. Solid Back Occluder + Flush Gradient/Patterned Back Liner (`y_pos = -0.290` => Blender `+0.290`, facing `-Y`!)
    add_rounded_box("Shelf_BackWall", (width - 0.02, 0.065, height - 0.08), bevel=0.012, mat=m_back, parent=root, location=(0.0, depth * 0.5 - 0.035, height * 0.5))
    add_flat_label_quad("Back_PanelArt", width - 0.12, height - 0.18, -0.290, height * 0.52, face_front=True, mat=m_back_art, parent=root)

    # 4. Multi-Layer Top Canopy Cornice + Valance + Overhang Cove LED + Header Signboard
    add_rounded_box("Shelf_RoofCornice", (width + 0.12, depth + 0.08, 0.11), bevel=0.028, mat=m_roof, parent=root, location=(0.0, -0.02, height))
    add_rounded_box("Shelf_RoofMetal", (width + 0.14, depth + 0.095, 0.026), bevel=0.006, mat=m_metal, parent=root, location=(0.0, -0.02, height - 0.045))
    add_rounded_box("Shelf_CanopyAccent", (width - 0.04, 0.04, 0.055), bevel=0.010, mat=m_frame, parent=root, location=(0.0, -depth * 0.5 - 0.038, height - 0.055))
    add_rounded_box("Shelf_CanopyLED", (width - 0.14, 0.024, 0.016), bevel=0.004, mat=m_led, parent=root, location=(0.0, -depth * 0.5 + 0.016, height - 0.058))

    add_rounded_box("Shelf_SignBoardBox", (width + 0.06, 0.10, 0.38), bevel=0.022, mat=m_frame, parent=root, location=(0.0, -depth * 0.24, height + 0.24))
    add_rounded_box("Shelf_SignTopTrim", (width + 0.09, 0.12, 0.036), bevel=0.008, mat=m_roof, parent=root, location=(0.0, -depth * 0.24, height + 0.435))
    add_flat_label_quad("Sign_Header", width + 0.02, 0.34, depth * 0.24 + 0.052, height + 0.24, face_front=True, mat=m_sign, parent=root)

    # 5. Exact Tier Planks (top face lands right at tierY!) + Layered Front Price Rail + Under-Tier LED Light Bars
    for idx, ty in enumerate(tiers):
        add_rounded_box(
            f"Shelf_Plank_{idx}",
            (width - 0.08, depth - 0.08, 0.048),
            bevel=0.012,
            mat=m_plank,
            parent=root,
            location=(0.0, -0.01, ty - 0.024),
        )
        add_rounded_box(
            f"Shelf_Rail_{idx}",
            (width - 0.09, 0.030, 0.044),
            bevel=0.008,
            mat=m_rail,
            parent=root,
            location=(0.0, -depth * 0.5 + 0.035, ty - 0.023),
        )
        add_rounded_box(
            f"Shelf_RailMetal_{idx}",
            (width - 0.10, 0.014, 0.012),
            bevel=0.003,
            mat=m_metal,
            parent=root,
            location=(0.0, -depth * 0.5 + 0.023, ty - 0.036),
        )
        # Integrated under-tier showcase LED diffuser + brushed metal housing tucked neatly below tier above
        led_z = (tiers[idx + 1] - 0.056) if idx < len(tiers) - 1 else (height - 0.072)
        add_rounded_box(
            f"Shelf_LEDHousing_{idx}",
            (width - 0.18, 0.036, 0.014),
            bevel=0.003,
            mat=m_metal,
            parent=root,
            location=(0.0, -depth * 0.5 + 0.085, led_z + 0.008),
        )
        add_rounded_box(
            f"Shelf_LED_{idx}",
            (width - 0.22, 0.026, 0.014),
            bevel=0.004,
            mat=m_led,
            parent=root,
            location=(0.0, -depth * 0.5 + 0.085, led_z),
        )

    ground_scene_to_z0()
    fname = "shelf_chilled.glb" if is_chilled else "shelf_standard.glb"
    export_glb(os.path.join(OUT_DIR, fname))


def build_checkout_pos():
    """Warehouse-journey-3d inspired friendly POS Register, Touch Monitor, Scanner Cradle & Awning Sign."""
    reset_scene()
    root = make_empty("Root_CheckoutPOS")

    m_emerald = make_material("POS_Emerald", (0.12, 0.66, 0.44), roughness=0.38)
    m_cream = make_material("POS_Cream", (0.98, 0.97, 0.93), roughness=0.42)
    m_dark = make_material("POS_Dark", (0.16, 0.22, 0.30), roughness=0.35, metallic=0.25)
    m_screen = make_material("POS_Screen", (0.28, 0.90, 0.78), roughness=0.18, emission=(0.18, 0.72, 0.62), emission_strength=0.65)
    m_gold = make_material("POS_Gold", (1.0, 0.80, 0.22), roughness=0.35)
    m_sign = make_material("Mat_HeaderSign", (1.0, 1.0, 1.0), roughness=0.45)

    # Cash drawer + curved housing
    add_rounded_box("POS_Drawer", (0.50, 0.38, 0.12), bevel=0.02, mat=m_cream, parent=root, location=(0.0, 0.0, 0.06))
    add_rounded_box("POS_DrawerAccent", (0.44, 0.03, 0.06), bevel=0.006, mat=m_emerald, parent=root, location=(0.0, -0.19, 0.06))
    # Pedestal Neck & Tilted Screen
    add_cylinder("POS_Stand", 0.04, 0.048, 0.18, segs=16, mat=m_dark, parent=root, location=(0.0, 0.02, 0.20))
    add_rounded_box("POS_MonitorBody", (0.40, 0.045, 0.28), bevel=0.015, mat=m_dark, parent=root, location=(0.0, 0.02, 0.34), rotation=(-0.22, 0.0, 0.0))
    add_rounded_box("POS_MonitorScreen", (0.35, 0.015, 0.23), bevel=0.004, mat=m_screen, parent=root, location=(0.0, -0.004, 0.34), rotation=(-0.22, 0.0, 0.0))
    # Cute handheld barcode scanner in side cradle
    add_rounded_box("POS_Cradle", (0.08, 0.09, 0.10), bevel=0.012, mat=m_emerald, parent=root, location=(0.30, -0.04, 0.05))
    add_capsule("POS_ScannerHandle", radius=0.018, length=0.11, mat=m_dark, parent=root, location=(0.30, -0.04, 0.14), rotation=(-0.25, 0.0, 0.0))
    add_rounded_box("POS_ScannerHead", (0.045, 0.08, 0.038), bevel=0.01, mat=m_gold, parent=root, location=(0.30, -0.07, 0.21), rotation=(0.15, 0.0, 0.0))
    # Card reader pad on left
    add_rounded_box("POS_CardPad", (0.11, 0.15, 0.04), bevel=0.01, mat=m_dark, parent=root, location=(-0.31, -0.05, 0.02), rotation=(-0.2, 0.0, 0.0))
    add_rounded_box("POS_CardScreen", (0.08, 0.06, 0.01), bevel=0.002, mat=m_screen, parent=root, location=(-0.31, -0.07, 0.045), rotation=(-0.2, 0.0, 0.0))

    # Overhead Striped Awning & Sign
    for sx in (-0.82, 0.82):
        add_cylinder(f"POS_Pole_{sx:.2f}", 0.028, 0.032, 1.38, segs=12, mat=m_cream, parent=root, location=(sx, 0.12, 0.69))
    for i in range(6):
        col = m_emerald if i % 2 == 0 else m_gold
        add_rounded_box(
            f"POS_AwningSlat_{i}",
            (0.32, 0.66, 0.065),
            bevel=0.015,
            mat=col,
            parent=root,
            location=(-0.80 + i * 0.32, 0.0, 1.48),
            rotation=(-0.28, 0.0, 0.0),
        )
    add_rounded_box("POS_SignPlaque", (1.46, 0.08, 0.44), bevel=0.018, mat=m_emerald, parent=root, location=(0.0, -0.10, 1.18))
    add_flat_label_quad("Sign_Header", 1.38, 0.38, 0.142, 1.18, face_front=True, mat=m_sign, parent=root)

    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "checkout_pos.glb"))


def build_shopping_basket():
    reset_scene()
    root = make_empty("Root_ShoppingBasket")
    m_green = make_material("Basket_Green", (0.14, 0.72, 0.48), roughness=0.45)
    m_rim = make_material("Basket_Yellow", (1.0, 0.82, 0.24), roughness=0.38)
    m_handle = make_material("Basket_Dark", (0.16, 0.26, 0.34), roughness=0.45)

    # Tapered basket body + thick rim + twin handles
    add_rounded_box("Basket_Base", (0.34, 0.24, 0.028), bevel=0.01, mat=m_green, parent=root, location=(0.0, 0.0, 0.014))
    for sy in (-0.115, 0.115):
        add_rounded_box(f"Basket_WallFB_{sy:.2f}", (0.36, 0.022, 0.18), bevel=0.008, mat=m_green, parent=root, location=(0.0, sy, 0.10), rotation=(sy * 0.7, 0.0, 0.0))
    for sx in (-0.175, 0.175):
        add_rounded_box(f"Basket_WallLR_{sx:.2f}", (0.022, 0.24, 0.18), bevel=0.008, mat=m_green, parent=root, location=(sx, 0.0, 0.10), rotation=(0.0, -sx * 0.4, 0.0))
    add_rounded_box("Basket_TopRim", (0.40, 0.29, 0.028), bevel=0.01, mat=m_rim, parent=root, location=(0.0, 0.0, 0.19))
    for sy in (-0.135, 0.135):
        add_capsule(f"Basket_Handle_{sy:.2f}", radius=0.010, length=0.20, mat=m_handle, parent=root, location=(0.0, sy, 0.205), rotation=(0.0, math.pi / 2, 0.0))

    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "shopping_basket.glb"))


def build_entrance_arch():
    reset_scene()
    root = make_empty("Root_EntranceArch")
    m_gold = make_material("Arch_Gold", (1.0, 0.76, 0.18), roughness=0.38)
    m_emerald = make_material("Arch_Emerald", (0.14, 0.68, 0.46), roughness=0.42)
    m_wood = make_material("Arch_Cream", (0.98, 0.94, 0.84), roughness=0.52)
    m_sign = make_material("Mat_HeaderSign", (1.0, 1.0, 1.0), roughness=0.45)

    for sx in (-1.75, 1.75):
        add_cylinder(f"Arch_Plinth_{sx:.2f}", 0.16, 0.14, 0.24, segs=16, bevel=0.02, mat=m_emerald, parent=root, location=(sx, 0.0, 0.12))
        add_cylinder(f"Arch_Post_{sx:.2f}", 0.10, 0.11, 2.55, segs=16, bevel=0.015, mat=m_gold, parent=root, location=(sx, 0.0, 1.48))
        add_sphere(f"Arch_Finial_{sx:.2f}", radius=0.14, mat=m_emerald, parent=root, location=(sx, 0.0, 2.86))

    add_rounded_box("Arch_Beam", (3.85, 0.18, 0.82), bevel=0.04, mat=m_emerald, parent=root, location=(0.0, 0.0, 2.88))
    add_rounded_box("Arch_Trim", (3.94, 0.21, 0.10), bevel=0.02, mat=m_gold, parent=root, location=(0.0, 0.0, 3.30))
    add_flat_label_quad("Sign_Header", 3.55, 0.68, 0.095, 2.88, face_front=True, mat=m_sign, parent=root)
    add_flat_label_quad("Sign_HeaderBack", 3.55, 0.68, 0.095, 2.88, face_front=False, mat=m_sign, parent=root)

    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "entrance_arch.glb"))


def build_campus_props():
    """Campus bench, planter box with flowers/shrubs, and Nutri campus signpost."""
    # 1. Campus Bench
    reset_scene()
    root = make_empty("Root_Bench")
    m_wood = make_material("Bench_Wood", (0.74, 0.50, 0.30), roughness=0.64)
    m_iron = make_material("Bench_Iron", (0.24, 0.32, 0.38), roughness=0.45, metallic=0.45)

    for s in range(3):
        add_rounded_box(f"Bench_SeatSlat_{s}", (1.56, 0.13, 0.045), bevel=0.01, mat=m_wood, parent=root, location=(0.0, -0.15 + s * 0.15, 0.45))
    for s in range(2):
        add_rounded_box(f"Bench_BackSlat_{s}", (1.56, 0.045, 0.13), bevel=0.01, mat=m_wood, parent=root, location=(0.0, 0.22, 0.64 + s * 0.16), rotation=(0.14, 0.0, 0.0))
    for sx in (-0.60, 0.60):
        add_rounded_box(f"Bench_Frame_{sx:.2f}", (0.07, 0.46, 0.44), bevel=0.014, mat=m_iron, parent=root, location=(sx, 0.0, 0.22))
        add_rounded_box(f"Bench_Arm_{sx:.2f}", (0.07, 0.42, 0.05), bevel=0.012, mat=m_iron, parent=root, location=(sx, 0.0, 0.60))
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "campus_bench.glb"))

    # 2. Campus Planter Box with sculpted foliage & pastel blooms
    reset_scene()
    root = make_empty("Root_Planter")
    m_cedar = make_material("Planter_Cedar", (0.56, 0.38, 0.24), roughness=0.72)
    m_trim = make_material("Planter_Rim", (0.78, 0.58, 0.38), roughness=0.66)
    m_shrub = make_material("Planter_Shrub", (0.40, 0.58, 0.34), roughness=0.82)
    m_flowers = [
        make_material("Planter_Fl0", (0.98, 0.80, 0.34), roughness=0.6),
        make_material("Planter_Fl1", (0.96, 0.54, 0.48), roughness=0.6),
        make_material("Planter_Fl2", (0.76, 0.64, 0.90), roughness=0.6),
    ]
    add_rounded_box("Planter_Box", (2.4, 0.72, 0.36), bevel=0.025, mat=m_cedar, parent=root, location=(0.0, 0.0, 0.18))
    add_rounded_box("Planter_TopLip", (2.48, 0.78, 0.06), bevel=0.015, mat=m_trim, parent=root, location=(0.0, 0.0, 0.36))
    for i, bx in enumerate((-0.82, -0.28, 0.28, 0.82)):
        add_sphere(f"Planter_Bush_{i}", radius=0.28, scale=(1.15, 0.95, 0.78), mat=m_shrub, parent=root, location=(bx, 0.0, 0.46))
        add_sphere(f"Planter_Bloom_{i}", radius=0.085, mat=m_flowers[i % 3], parent=root, location=(bx + 0.07, -0.10, 0.63))
    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "campus_planter.glb"))

    # 3. Campus Directional Signpost (shows Nutri School / Street / Home directions in yard!)
    reset_scene()
    root = make_empty("Root_CampusSign")
    m_post = make_material("Sign_WoodPost", (0.52, 0.35, 0.22), roughness=0.72)
    m_board = make_material("Sign_GreenBoard", (0.24, 0.50, 0.36), roughness=0.58)
    m_sign = make_material("Mat_HeaderSign", (1.0, 1.0, 1.0), roughness=0.48)

    for sx in (-0.78, 0.78):
        add_cylinder(f"Sign_Post_{sx:.2f}", 0.065, 0.075, 1.85, segs=12, bevel=0.01, mat=m_post, parent=root, location=(sx, 0.0, 0.925))
    add_rounded_box("Sign_Board", (2.15, 0.10, 0.92), bevel=0.025, mat=m_board, parent=root, location=(0.0, 0.0, 1.44))
    add_rounded_box("Sign_Roof", (2.30, 0.28, 0.08), bevel=0.02, mat=m_post, parent=root, location=(0.0, 0.0, 1.92))
    add_flat_label_quad("Sign_Header", 2.02, 0.80, 0.055, 1.44, face_front=True, mat=m_sign, parent=root)
    add_flat_label_quad("Sign_HeaderBack", 2.02, 0.80, 0.055, 1.44, face_front=False, mat=m_sign, parent=root)

    ground_scene_to_z0()
    export_glb(os.path.join(OUT_DIR, "campus_signpost.glb"))


if __name__ == "__main__":
    build_shelf(is_chilled=False)
    build_shelf(is_chilled=True)
    build_checkout_pos()
    build_shopping_basket()
    build_entrance_arch()
    build_campus_props()
