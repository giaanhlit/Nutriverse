#!/usr/bin/env python3
"""
Production build & pre-deployment audit script for NUTRIVERSE.

Performs:
  1. Validates vercel.json and importmap entries in index.html.
  2. Verifies all relative asset URLs in HTML/JS (GLB, GLTF, BIN, PNG, M4A, MP3, CSS, JS).
  3. Verifies every KayKit .gltf references an existing .bin buffer and atlas PNG.
  4. Scans client source for accidental secrets/API keys or localhost URLs in asset fetches.
  5. Outputs a clean deployable production bundle in ./dist/ (excluding tools/, legacy_backup/, OS caches).
"""

import json
import os
import re
import shutil
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DIST = os.path.join(ROOT, "dist")


def check_vercel_json(errors: list[str]) -> None:
    path = os.path.join(ROOT, "vercel.json")
    if not os.path.isfile(path):
        errors.append("Missing vercel.json")
        return
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        if data.get("outputDirectory") != ".":
            errors.append("vercel.json outputDirectory should be '.' for static deployment")
    except Exception as exc:
        errors.append(f"Invalid vercel.json: {exc}")


def check_importmap_and_html(errors: list[str]) -> None:
    html_path = os.path.join(ROOT, "index.html")
    with open(html_path, "r", encoding="utf-8") as f:
        html = f.read()

    # Check local stylesheet & module script links
    for m in re.finditer(r'(?:href|src)="(\./[^"?]+)(?:\?[^"]*)?"', html):
        rel = m.group(1)[2:]
        if not os.path.isfile(os.path.join(ROOT, rel)):
            errors.append(f"Missing HTML local reference: {rel}")

    # Parse importmap
    im_match = re.search(r'<script type="importmap">\s*(\{.*?\})\s*</script>', html, re.S)
    if not im_match:
        errors.append("Missing <script type=\"importmap\"> in index.html")
        return
    try:
        im = json.loads(im_match.group(1))
    except Exception as exc:
        errors.append(f"Invalid importmap JSON: {exc}")
        return

    imports = im.get("imports", {})
    for key, val in imports.items():
        if val.startswith("./"):
            rel = val.split("?")[0][2:]
            if not os.path.isfile(os.path.join(ROOT, rel)):
                errors.append(f"Missing importmap target file: {rel} (for key {key})")

    # Verify every local JS module under src/ is included in importmap
    for dirpath, _, filenames in os.walk(os.path.join(ROOT, "src")):
        for fn in filenames:
            if not fn.endswith(".js") or fn == "main.js":
                continue
            rel = "./" + os.path.relpath(os.path.join(dirpath, fn), ROOT).replace(os.sep, "/")
            if rel not in imports:
                errors.append(f"JS module missing from index.html importmap: {rel}")


def check_asset_references(errors: list[str]) -> int:
    checked = 0
    # Scan JS files for './assets/...'
    asset_pattern = re.compile(r"""['"](\./assets/[^'"]+)['"]""")
    for dirpath, _, filenames in os.walk(os.path.join(ROOT, "src")):
        for fn in filenames:
            if not fn.endswith(".js"):
                continue
            fpath = os.path.join(dirpath, fn)
            with open(fpath, "r", encoding="utf-8") as f:
                content = f.read()
            for m in asset_pattern.finditer(content):
                rel = m.group(1)[2:]
                full = os.path.join(ROOT, rel)
                checked += 1
                if not os.path.exists(full):
                    errors.append(f"Missing asset referenced in {os.path.relpath(fpath, ROOT)}: {rel}")

    # Check KayKit GLTF companion .bin and .png URIs + KEY list in assetRegistry.js
    reg_path = os.path.join(ROOT, "src", "world", "assetRegistry.js")
    with open(reg_path, "r", encoding="utf-8") as f:
        reg_text = f.read()
    keys_match = re.search(r"export const KAYKIT_ASSET_KEYS = \[(.*?)\];", reg_text, re.S)
    if keys_match:
        for km in re.finditer(r"'([a-zA-Z0-9_]+)'", keys_match.group(1)):
            key = km.group(1)
            gltf_rel = os.path.join("assets", "kaykit", f"{key}.gltf")
            gltf_full = os.path.join(ROOT, gltf_rel)
            checked += 1
            if not os.path.isfile(gltf_full):
                errors.append(f"Missing KayKit GLTF: {gltf_rel}")
                continue
            with open(gltf_full, "r", encoding="utf-8") as gf:
                gdata = json.load(gf)
            for buf in gdata.get("buffers", []):
                uri = buf.get("uri")
                if uri:
                    checked += 1
                    buf_full = os.path.join(ROOT, "assets", "kaykit", uri)
                    if not os.path.isfile(buf_full):
                        errors.append(f"Missing KayKit buffer {uri} required by {gltf_rel}")
            for img in gdata.get("images", []):
                uri = img.get("uri")
                if uri:
                    checked += 1
                    img_full = os.path.join(ROOT, "assets", "kaykit", uri)
                    if not os.path.isfile(img_full):
                        errors.append(f"Missing KayKit image {uri} required by {gltf_rel}")
    return checked


def check_security_hygiene(errors: list[str], warnings: list[str]) -> None:
    secret_patterns = [
        ("OpenAI-style key", re.compile(r"sk-[A-Za-z0-9]{24,}")),
        ("AWS key", re.compile(r"AKIA[0-9A-Z]{16}")),
        ("Private key header", re.compile(r"-----BEGIN (?:RSA |EC |)PRIVATE KEY-----")),
        ("Google API key", re.compile(r"AIza[0-9A-Za-z\-_]{35}")),
    ]
    scan_dirs = [os.path.join(ROOT, "src"), os.path.join(ROOT, "styles")]
    scan_files = [os.path.join(ROOT, "index.html"), os.path.join(ROOT, "vercel.json")]

    for d in scan_dirs:
        for dp, _, fns in os.walk(d):
            for fn in fns:
                scan_files.append(os.path.join(dp, fn))

    for fp in scan_files:
        with open(fp, "r", encoding="utf-8", errors="ignore") as f:
            txt = f.read()
        for label, pat in secret_patterns:
            if pat.search(txt):
                errors.append(f"Potential secret ({label}) found in {os.path.relpath(fp, ROOT)}")
        # Flag unintended http://localhost asset URLs (excluding explicit localhost hostname gate)
        for m in re.finditer(r"https?://(?:localhost|127\.0\.0\.1)", txt):
            errors.append(f"Hardcoded localhost URL in {os.path.relpath(fp, ROOT)}: {m.group(0)}")


def build_dist() -> tuple[int, int, list[tuple[int, str]]]:
    if os.path.exists(DIST):
        shutil.rmtree(DIST)
    os.makedirs(DIST, exist_ok=True)

    for top in ("index.html", "vercel.json"):
        shutil.copy2(os.path.join(ROOT, top), os.path.join(DIST, top))

    def ignore_junk(_dir, names):
        return [n for n in names if n in (".DS_Store", "__pycache__") or n.endswith(".pyc")]

    for folder in ("styles", "src", "assets"):
        shutil.copytree(os.path.join(ROOT, folder), os.path.join(DIST, folder), ignore=ignore_junk)

    file_count = 0
    total_bytes = 0
    sizes: list[tuple[int, str]] = []
    for dp, _, fns in os.walk(DIST):
        for fn in fns:
            fp = os.path.join(dp, fn)
            sz = os.path.getsize(fp)
            file_count += 1
            total_bytes += sz
            sizes.append((sz, os.path.relpath(fp, DIST)))
    sizes.sort(reverse=True)
    return file_count, total_bytes, sizes


def main() -> int:
    errors: list[str] = []
    warnings: list[str] = []

    check_vercel_json(errors)
    check_importmap_and_html(errors)
    asset_checks = check_asset_references(errors)
    check_security_hygiene(errors, warnings)

    if errors:
        print("PRODUCTION AUDIT FAILED:")
        for e in errors:
            print(f"  [ERROR] {e}")
        return 1

    count, total_bytes, top_files = build_dist()
    print("=== NUTRIVERSE PRODUCTION BUILD SUCCEEDED ===")
    print(f"Verified references : {asset_checks} asset/dependency checks passed")
    print(f"Deployable files    : {count} files in dist/")
    print(f"Total bundle size   : {total_bytes / (1024 * 1024):.2f} MB ({total_bytes:,} bytes)")
    print("Top 5 largest assets:")
    for sz, rel in top_files[:5]:
        print(f"  - {sz / 1024:7.1f} KB  {rel}")
    for w in warnings:
        print(f"  [WARN] {w}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
