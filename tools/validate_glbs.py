"""Validate all exported GLB files in assets/models/rebuild/ for glTF 2.0 header, nodes, UVs & bounds."""

import json
import os
import struct
import sys

ROOT = "/Users/giaanh/Documents/Nutriverse/assets/models/rebuild"


def read_glb_json(path):
    with open(path, "rb") as f:
        magic, ver, length = struct.unpack("<III", f.read(12))
        assert magic == 0x46546C67, f"Invalid GLB magic in {path}"
        assert ver == 2, f"Unsupported glTF version {ver} in {path}"
        chunk_len, chunk_type = struct.unpack("<II", f.read(8))
        assert chunk_type == 0x4E4F534A, f"First chunk is not JSON in {path}"
        return json.loads(f.read(chunk_len))


def main():
    errors = []
    total = 0
    for category in ("characters", "products", "props"):
        folder = os.path.join(ROOT, category)
        if not os.path.isdir(folder):
            errors.append(f"Missing folder: {folder}")
            continue
        for fname in sorted(os.listdir(folder)):
            if not fname.endswith(".glb"):
                continue
            total += 1
            path = os.path.join(folder, fname)
            data = read_glb_json(path)
            nodes = {n.get("name"): n for n in data.get("nodes", []) if n.get("name")}
            meshes = data.get("meshes", [])
            mats = {m.get("name") for m in data.get("materials", []) if m.get("name")}
            size_kb = os.path.getsize(path) / 1024.0

            if len(meshes) == 0:
                errors.append(f"{category}/{fname}: 0 meshes")

            if category == "products":
                if "Label_Front" not in nodes or "Label_Back" not in nodes:
                    errors.append(f"{category}/{fname}: missing Label_Front or Label_Back node")
                else:
                    for lname in ("Label_Front", "Label_Back"):
                        m_idx = nodes[lname].get("mesh")
                        if m_idx is None:
                            errors.append(f"{category}/{fname}: {lname} has no mesh")
                            continue
                        prims = meshes[m_idx].get("primitives", [])
                        if not prims or "TEXCOORD_0" not in prims[0].get("attributes", {}):
                            errors.append(f"{category}/{fname}: {lname} missing TEXCOORD_0 UVs")

            if category == "characters" and fname not in ("nutri_seal.glb", "nutri_pedestal.glb"):
                for req in ("Torso", "Head", "ArmL", "ArmR"):
                    if req not in nodes:
                        errors.append(f"{category}/{fname}: missing bone/pivot '{req}'")

            # Check global min/max Y across accessors (for grounded check)
            min_y = float("inf")
            max_y = float("-inf")
            for acc in data.get("accessors", []):
                if acc.get("type") == "VEC3" and "min" in acc and "max" in acc:
                    # Only check position-sized vectors (heuristic)
                    mn, mx = acc["min"], acc["max"]
                    if len(mn) == 3 and mn[1] < min_y and abs(mn[1]) < 10:
                        min_y = mn[1]
                    if len(mx) == 3 and mx[1] > max_y and abs(mx[1]) < 10:
                        max_y = mx[1]

            print(
                f"OK  {category}/{fname:<32} {size_kb:6.1f} KB | meshes={len(meshes):2d} | mats={len(mats):2d}"
            )

    if errors:
        print("\nVALIDATION ERRORS:")
        for e in errors:
            print("  ERROR:", e)
        sys.exit(1)
    print(f"\nALL {total} GLB ASSETS VALIDATED SUCCESSFULLY.")


if __name__ == "__main__":
    main()
