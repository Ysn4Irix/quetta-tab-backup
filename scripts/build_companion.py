#!/usr/bin/env python3
"""Package companion/android-sender and companion/pc-viewer as unpacked folders and ZIPs."""
from __future__ import annotations

import hashlib
import json
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COMPANION = ROOT / "companion"
SHARED = COMPANION / "shared"
ICONS_SRC = ROOT / "extension" / "icons"
DIST = ROOT / "dist"
UNPACKED = DIST / "unpacked"

TARGETS = (
    ("android-sender", "Quetta_Sync_Android"),
    ("pc-viewer", "Quetta_PC_Tab_Viewer"),
)


def copy_tree_clean(src: Path, dst: Path) -> None:
    if dst.exists():
        shutil.rmtree(dst)
    dst.mkdir(parents=True, exist_ok=True)
    for path in sorted(src.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(src)
        if any(part.startswith(".") for part in rel.parts):
            continue
        target = dst / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, target)


def build_target(subdir: str, archive_prefix: str) -> None:
    source = COMPANION / subdir
    manifest = json.loads((source / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    stage_dir = UNPACKED / subdir

    copy_tree_clean(source, stage_dir)
    copy_tree_clean(SHARED, stage_dir / "shared")
    copy_tree_clean(ICONS_SRC, stage_dir / "icons")

    zip_path = DIST / f"{archive_prefix}_v{version}.zip"
    files = sorted(
        p for p in stage_dir.rglob("*")
        if p.is_file() and not any(part.startswith(".") for part in p.relative_to(stage_dir).parts)
    )
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for file_path in files:
            entry = zipfile.ZipInfo(file_path.relative_to(stage_dir).as_posix())
            entry.date_time = (2026, 1, 1, 0, 0, 0)
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.external_attr = 0o644 << 16
            archive.writestr(entry, file_path.read_bytes())

    with zipfile.ZipFile(zip_path) as archive:
        if archive.testzip() is not None:
            raise RuntimeError(f"Corrupt ZIP entry in {zip_path}")
        names = set(archive.namelist())
        if "manifest.json" not in names:
            raise RuntimeError(f"manifest.json missing at root of {zip_path}")
        for required in (
            manifest.get("background", {}).get("service_worker"),
            manifest.get("action", {}).get("default_popup"),
            manifest.get("options_ui", {}).get("page"),
            *manifest.get("icons", {}).values(),
            *manifest.get("action", {}).get("default_icon", {}).values(),
            "shared/crypto.js",
            "shared/schema.js",
            "shared/adapters/github-repo.js",
        ):
            if required and required not in names:
                raise RuntimeError(f"Missing {required} in {zip_path}")

    print(f"Built {stage_dir}")
    print(f"Built {zip_path}")
    print(f"SHA-256: {hashlib.sha256(zip_path.read_bytes()).hexdigest()}")


def main() -> None:
    DIST.mkdir(parents=True, exist_ok=True)
    for subdir, prefix in TARGETS:
        build_target(subdir, prefix)


if __name__ == "__main__":
    main()
