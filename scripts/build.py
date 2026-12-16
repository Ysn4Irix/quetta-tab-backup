#!/usr/bin/env python3
"""Create and validate an installable ZIP with manifest.json at its root."""
import argparse
import hashlib
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "extension"

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Override output ZIP path")
    args = parser.parse_args()
    manifest = json.loads((SOURCE / "manifest.json").read_text(encoding="utf-8"))
    destination = (args.output or ROOT / "dist" / f"Quetta_Local_Tab_Backup_v{manifest['version']}.zip").resolve()
    if destination.is_relative_to(SOURCE):
        parser.error("Output must not be inside extension/")
    destination.parent.mkdir(parents=True, exist_ok=True)
    files = sorted(p for p in SOURCE.rglob("*") if p.is_file()
                   and not any(x.startswith(".") for x in p.relative_to(SOURCE).parts))
    with zipfile.ZipFile(destination, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for source in files:
            entry = zipfile.ZipInfo(source.relative_to(SOURCE).as_posix())
            entry.date_time = (2026, 1, 1, 0, 0, 0)
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.external_attr = 0o644 << 16
            archive.writestr(entry, source.read_bytes())
    with zipfile.ZipFile(destination) as archive:
        if archive.testzip() is not None or "manifest.json" not in archive.namelist():
            raise RuntimeError("Invalid extension archive")
        for file in files:
            assert archive.read(file.relative_to(SOURCE).as_posix()) == file.read_bytes()
    print(f"Built {destination}")
    print(f"SHA-256: {hashlib.sha256(destination.read_bytes()).hexdigest()}")

if __name__ == "__main__":
    main()
